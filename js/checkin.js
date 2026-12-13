/* Student check-in rules: what the big button should do today, and checking in with a code. */
import { S, me, save } from './state.js';
import { cfg } from './config.js';
import { todayStr, toMin, nowMinutes } from './utils.js';
import { entriesOn } from './schedule.js';
import { STATUS, key, activeSessions } from './attendance.js';

/**
 * Everything the student home screens need to know about today, for one student.
 *   todays    - today's class meetings (sorted by start)
 *   act       - open QR check-in sessions today
 *   ciList    - subjects the button checks in to (open sessions, else today's classes)
 *   requested - a check-in request is waiting for the instructor
 *   notYet    - no session is open and no class has started yet
 *   allIn     - checked in (any status except Absent) to everything in ciList
 *   done      - nothing to check in to right now (button greyed out)
 *   excuse    - { code, date, sent } when marked Absent in a class that has started
 *   lateCode  - subject marked Late in a class that has started (admission slip)
 *   doneLabel - 'Checked in' / 'Excused' for a finished day, else ''
 */
export function studentDay(st, now = new Date()) {
  const today = todayStr(), nowMin = nowMinutes(now);
  const todays = entriesOn(now.getDay());
  const act = activeSessions().filter(s => s.date === today);
  const status = code => { const r = S.records[key(code, today)]; const v = r && r[st.id]; return v && v.s; };
  const isIn = code => { const s = status(code); return !!(s && s !== 'A'); };

  const ciList = act.length ? act.map(s => s.subject) : Array.from(new Set(todays.map(s => s.code)));
  const requested = !act.length && S.excuses.some(x => x.kind === 'checkin' && x.sid === st.id && x.status === 'pending' && x.date === today);
  const notYet = !act.length && !todays.some(e => toMin(e.start) <= nowMin);
  const allIn = ciList.length > 0 && ciList.every(isIn);
  const done = requested || notYet || allIn || (!act.length && ciList.length === 0);

  // Excuse / admission slip only apply to classes that have already started and have no open session.
  const started = new Set(todays.filter(e => toMin(e.start) <= nowMin).map(e => e.code));
  const absent = act.length ? [] : S.subjects.map(x => x.code).filter(c => started.has(c) && status(c) === 'A');
  const unsent = absent.find(c => !S.excuses.some(x => x.sid === st.id && x.subject === c && x.date === today && x.status !== 'declined'));
  const excuse = !absent.length ? null : unsent ? { code: unsent, date: today, sent: false } : { code: absent[0], date: today, sent: true };
  const lateCode = !excuse && !act.length ? ciList.find(c => started.has(c) && status(c) === 'L') : undefined;

  const marks = S.subjects.map(x => status(x.code)).filter(v => v && v !== 'A');
  const doneLabel = allIn || (done && !requested && marks.length) ? (marks.length && marks.every(v => v === 'E') ? 'Excused' : 'Checked in') : '';

  return { st, now, today, nowMin, todays, act, ciList, requested, notYet, allIn, done, excuse, lateCode, doneLabel };
}

/** Checks the current student in with a 6-digit session code. Late after cfg.lateMin minutes. */
export function doCheckIn(raw) {
  const code = String(raw || '').replace(/\D/g, '');
  if (code.length !== 6) return { ok: false, msg: 'Please enter all 6 digits.' };
  const sess = activeSessions().find(s => s.code === code);
  if (!sess) return { ok: false, msg: 'That code is not valid or has already closed. Ask your instructor.' };
  const k = key(sess.subject, sess.date);
  const rec = S.records[k] || (S.records[k] = {});
  const prev = rec[me];
  if (prev && prev.s && prev.s !== 'A') return { ok: false, msg: `You are already marked ${STATUS[prev.s].label} for ${sess.subject}.` };
  const mins = (Date.now() - sess.startedAt) / 60000;
  const s = mins > cfg.lateMin ? 'L' : 'P';
  rec[me] = { s, n: `Self check-in ${new Date().toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}` };
  save();
  return { ok: true, s, sess };
}
