/* Automatic marks for today's subjects, so nobody is left unmarked:
     - cfg.lateMin minutes or more after the subject starts, anyone with no mark becomes Late
     - once the subject ends, anyone still without a real check-in becomes Absent
   Automatic marks carry auto:1. A person marking the student, an approved request, or a check-in with
   the QR code replaces them (the QR code "redeems" an automatic Late or Absent while it is open).
   Marks a person made are never touched; only automatic ones move on.
   The QR check-in also opens by itself when a subject starts and runs cfg.autoQrMin minutes (once per
   subject per day, so closing it early keeps it closed). Returns true if anything changed. */
import { S, save } from './state.js';
import { cfg } from './config.js';
import { nowDate, nowMs } from './time.js';
import { todayStr, toMin, nowMinutes, parse, uid } from './utils.js';
import { entriesOn } from './schedule.js';
import { key, sessionCode } from './attendance.js';

export function autoMark() {
  const today = todayStr(), nowMin = nowMinutes();
  const spans = {};   // subject -> first start and last end today
  entriesOn(nowDate().getDay()).forEach(e => {
    const s = toMin(e.start), f = toMin(e.end), c = spans[e.code];
    spans[e.code] = c ? { s: Math.min(c.s, s), f: Math.max(c.f, f) } : { s, f };
  });
  let changed = false;
  const keep = S.sessions.filter(x => x.date >= today);   // drop sessions of earlier days
  if (keep.length !== S.sessions.length) { S.sessions = keep; changed = true; }
  Object.keys(spans).forEach(code => {
    const sp = spans[code], k = key(code, today);
    const startMs = parse(today).getTime() + sp.s * 60000, auto = today + '|' + code;
    if (nowMin >= sp.s && nowMs() < startMs + cfg.autoQrMin * 60000 && !(S.autoQr && S.autoQr[auto])
      && !S.sessions.some(x => x.subject === code && x.date === today && x.expiresAt > nowMs())) {
      S.sessions.push({ id: uid(), code: sessionCode(), subject: code, date: today, startedAt: startMs, expiresAt: Math.min(startMs + cfg.autoQrMin * 60000, parse(today).getTime() + sp.f * 60000) });
      (S.autoQr || (S.autoQr = {}))[auto] = 1;
      changed = true;
    }
    const want = nowMin >= sp.f ? 'A' : nowMin - sp.s >= cfg.lateMin ? 'L' : null;
    if (!want) return;
    S.students.forEach(st => {
      const cur = (S.records[k] || {})[st.id];
      if (cur && cur.s && !cur.auto) return;   // a person already marked this student
      if (cur && cur.auto && cur.s === want) return;
      (S.records[k] || (S.records[k] = {}))[st.id] = Object.assign({}, cur, { s: want, auto: 1 });
      changed = true;
    });
  });
  if (changed) save();
  return changed;
}
