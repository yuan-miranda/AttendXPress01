/* Attendance data rules: lookups, marks, counts, absence levels (FDA limit) and requests.
   Records are keyed 'YYYY-MM-DD|CODE' -> { studentId: { s: 'P' | 'L' | 'A' | 'E', n?: note } }. */
import { S, me, role, teacher, save } from './state.js';
import { cfg } from './config.js';
import { nowMs } from './time.js';
import { plural, parse, toMin } from './utils.js';
import { slotsOf } from './schedule.js';

export const STATUS = {
  P: { label: 'Present', short: 'P', cls: 'p' },
  L: { label: 'Late', short: 'L', cls: 'l' },
  A: { label: 'Absent', short: 'A', cls: 'a' },
  E: { label: 'Excused', short: 'E', cls: 'e' }
};
/** Status tag. auto = an automatic mark: a Late one is drawn half yellow, half red because it becomes Absent. */
export const sBadge = (s, auto) => s && STATUS[s] ? `<span class="badge ${STATUS[s].cls}${auto && s === 'L' ? ' auto' : ''}">${STATUS[s].label}</span>` : '<span class="badge none">Not marked</span>';

/* ---- lookups ---- */
export const key = (code, date) => `${date}|${code}`;
export const splitKey = k => { const i = k.indexOf('|'); return { date: k.slice(0, i), code: k.slice(i + 1) }; };
export const student = id => S.students.find(s => s.id === id);
export const subject = code => S.subjects.find(s => s.code === code);
/** A student's mark for one class meeting ({ s, n } or undefined). */
export const markOf = (code, date, sid) => (S.records[key(code, date)] || {})[sid];

/** Open QR check-ins: started and not yet closed by the clock (so moving the test clock just moves along them). */
export const activeSessions = () => S.sessions.filter(s => s.startedAt <= nowMs() && s.expiresAt > nowMs());
export const sessionFor = (code, date) => activeSessions().find(s => s.subject === code && s.date === date);

/* ---- requests (excuses and check-in requests share one list; kind: 'checkin' for the latter) ---- */
/** Subjects the signed-in teacher holds (everything when no teacher is picked, and always on the student side). */
export const mine = () => (role === 'instructor' && teacher ? S.subjects.filter(s => s.instructor === teacher) : S.subjects);
export const teachers = () => Array.from(new Set(S.subjects.map(s => s.instructor).filter(Boolean)));
/** Requests for the signed-in teacher's subjects only. */
export const myExcuses = () => { const codes = new Set(mine().map(s => s.code)); return S.excuses.filter(x => codes.has(x.subject)); };
export const pendingCount = () => myExcuses().filter(x => x.status === 'pending').length;
export const unseenDecisions = () => S.excuses.filter(x => x.sid === me && x.status !== 'pending' && x.seen === false);

/** Absences of a student that do not already have an open or approved excuse, newest first. */
export function excusable(sid) {
  // An absence can be excused once: pending, approved and declined requests all use it up. (A declined check-in request does not.)
  const taken = new Set(S.excuses.filter(x => x.sid === sid && (x.kind !== 'checkin' || x.status !== 'declined')).map(x => `${x.subject}|${x.date}`));
  const list = [];
  for (const k in S.records) {
    const { date, code } = splitKey(k); const m = S.records[k][sid];
    if (m && m.s === 'A' && !taken.has(`${code}|${date}`)) list.push({ date, code });
  }
  return list.sort((a, b) => b.date.localeCompare(a.date));
}

/* ---- counts ---- */
// stats() is called many times per screen (every student x subject); results are cached
// until the next save() or render.
let statsCache = new Map();
export function clearStatsCache() { statsCache = new Map(); }

/** Counts of P/L/A/E for a student, optionally limited to subject codes and a date range. */
export function stats(sid, codes, from, to) {
  const ck = `${sid}|${codes ? codes.join(',') : '*'}|${from || ''}|${to || ''}`;
  const hit = statsCache.get(ck); if (hit) return hit;
  const c = { P: 0, L: 0, A: 0, E: 0 };
  for (const k in S.records) {
    const { date, code } = splitKey(k);
    if (codes && !codes.includes(code)) continue;
    if (from && date < from) continue;
    if (to && date > to) continue;
    const m = S.records[k][sid];
    if (m && m.s && c[m.s] !== undefined) c[m.s]++;
  }
  const total = c.P + c.L + c.A + c.E;
  const den = c.P + c.L + c.A;   // excused days do not count against the student
  const out = Object.assign(c, { total, pct: den ? Math.round((c.P + c.L) / den * 100) : 100 });
  statsCache.set(ck, out);
  return out;
}

/** Overall attendance % of the whole class. */
export function overallRate() {
  let p = 0, den = 0;
  for (const k in S.records) for (const sid in S.records[k]) {
    const s = S.records[k][sid].s; if (!s || !student(sid)) continue;
    if (s === 'P' || s === 'L') { p++; den++; } else if (s === 'A') den++;
  }
  return den ? Math.round(p / den * 100) : 100;
}

/** Worst status of a student on one date across subjects (for the calendar). */
export function dayStatus(sid, date, codes) {
  const order = { A: 4, L: 3, E: 2, P: 1 };
  let worst = null;
  codes.forEach(c => { const m = markOf(c, date, sid); if (m && m.s && (!worst || order[m.s] > order[worst])) worst = m.s; });
  return worst;
}

/* ---- absence levels (FDA = failure due to absences) ---- */
export const LEVEL_LABEL = { ok: 'Good standing', warn: 'Warning', crit: 'Critical' };
export const RANK = { ok: 0, warn: 1, crit: 2 };
export function levelOf(abs) { const m = cfg.maxAbs; return abs >= m ? 'crit' : abs >= Math.max(1, m - 1) ? 'warn' : 'ok'; }
export const levelBadge = abs => { const l = levelOf(abs); return `<span class="badge ${l}">${LEVEL_LABEL[l]}</span>`; };

/** The worst level a student has in any subject. */
export function worstLevel(sid) {
  return S.subjects.reduce((w, s) => { const l = levelOf(stats(sid, [s.code]).A); return RANK[l] > RANK[w] ? l : w; }, 'ok');
}

export function remainingText(abs) {
  const left = cfg.maxAbs - abs;
  if (left <= 0) return `You reached the limit of ${cfg.maxAbs} absences. Please talk to your instructor right away.`;
  return `${plural(left, 'absence')} left before FDA`;
}

/** Every student-subject pair at warning or critical, worst first. */
export function riskList() {
  const out = [];
  S.students.forEach(st => S.subjects.forEach(sub => {
    const a = stats(st.id, [sub.code]).A; const l = levelOf(a);
    if (l !== 'ok') out.push({ st, sub, a, l });
  }));
  out.sort((x, y) => RANK[y.l] - RANK[x.l] || y.a - x.a || x.st.name.localeCompare(y.st.name));
  return out;
}

/* ---- marking ---- */
/** Sets a status; tapping the same status again clears it (keeps a note if there is one). */
export function setMark(code, date, sid, st) {
  const k = key(code, date); const rec = S.records[k] || (S.records[k] = {});
  const cur = rec[sid];
  if (cur && cur.s === st && !cur.auto) { delete cur.s; if (!cur.n) delete rec[sid]; }
  else { rec[sid] = Object.assign({}, cur, { s: st }); delete rec[sid].auto; }   // a person's mark replaces an automatic one
  if (!Object.keys(rec).length) delete S.records[k];
  save();
}

/** When the subject ends on that date (ms), or null if it has no class that day. A QR check-in never outlasts this. */
export function subjectEndMs(code, date) {
  const sb = subject(code); if (!sb) return null;
  const ends = slotsOf(sb).filter(x => x.d === parse(date).getDay()).map(x => toMin(x.end));
  return ends.length ? parse(date).getTime() + Math.max(...ends) * 60000 : null;
}

/** Four digits, the first pair a round number (20, 30, 40...) and the second pair random; not used by another open session. */
export function sessionCode() {
  const used = new Set(S.sessions.map(s => s.code));
  const rnd = n => { const a = new Uint32Array(1); (window.crypto || { getRandomValues: x => { x[0] = Math.random() * 4e9; } }).getRandomValues(a); return a[0] % n; };
  let code;
  do { code = `${1 + rnd(9)}0${String(rnd(100)).padStart(2, '0')}`; } while (used.has(code));
  return code;
}
