/* Student check-in rules: what the big button should do today, and checking in with a code. */
import { S, me, save } from './state.js';
import { cfg } from './config.js';
import { nowMs, nowDate } from './time.js';
import { todayStr, toMin, nowMinutes, parse } from './utils.js';
import { entriesOn, slotsOf } from './schedule.js';
import { STATUS, key, activeSessions, subject } from './attendance.js';
import { sendCheckIn } from './sync.js';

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
export function studentDay(st, now = nowDate()) {
  const today = todayStr(), nowMin = nowMinutes(now);
  const todays = entriesOn(now.getDay());
  const act = activeSessions().filter(s => s.date === today);
  const mark = code => { const r = S.records[key(code, today)]; return r && r[st.id]; };
  const status = code => { const v = mark(code); return v && v.s; };
  const isIn = code => { const v = mark(code); return !!(v && v.s && v.s !== 'A' && !v.auto); };   // automatic marks are not a check-in

  const ciList = act.length ? act.map(s => s.subject) : Array.from(new Set(todays.map(s => s.code)));
  const requested = !act.length && S.excuses.some(x => x.kind === 'checkin' && x.sid === st.id && x.status === 'pending' && x.date === today);
  const notYet = !act.length && !todays.some(e => toMin(e.start) <= nowMin);
  const allIn = ciList.length > 0 && ciList.every(isIn);
  const done = requested || notYet || allIn || (!act.length && ciList.length === 0);

  // Excuse / admission slip only apply to classes that have already started and have no open session.
  const started = new Set(todays.filter(e => toMin(e.start) <= nowMin).map(e => e.code));
  const absent = act.length ? [] : S.subjects.map(x => x.code).filter(c => started.has(c) && status(c) === 'A');
  const unsent = absent.find(c => !S.excuses.some(x => x.sid === st.id && x.subject === c && x.date === today && (x.kind !== 'checkin' || x.status !== 'declined')));   // any excuse request uses the absence up, declined too
  const sentList = S.excuses.filter(x => x.sid === st.id && x.date === today && x.kind !== 'checkin' && absent.includes(x.subject));
  const sentLabel = sentList.some(x => x.status === 'pending') ? 'Excuse sent' : 'Excuse declined';   // all done: say how it went
  const closed = !!absent.length && !unsent && !sentList.some(x => x.status === 'pending');   // every excuse was decided: nothing left to do
  const excuse = !absent.length || closed ? null : unsent ? { code: unsent, date: today, sent: false } : { code: absent[0], date: today, sent: true, label: sentLabel };
  const lateCode = !excuse && !act.length ? ciList.find(c => started.has(c) && status(c) === 'L') : undefined;

  const marks = S.subjects.map(x => mark(x.code)).filter(v => v && v.s && v.s !== 'A' && !v.auto).map(v => v.s);
  const doneLabel = allIn || (done && !requested && marks.length) ? (marks.length && marks.every(v => v === 'E') ? 'Excused' : 'Checked in') : '';

  return { st, now, today, nowMin, todays, act, ciList, requested, notYet, allIn, done, excuse, closed, lateCode, doneLabel };
}

/** Checks the current student in with a 4-digit session code. The server checks the code and records the mark. */
export async function doCheckIn(raw) {
  const code = String(raw || '').replace(/\D/g, '');
  if (code.length !== 4) return { ok: false, msg: 'Please enter all 4 digits.' };
  return sendCheckIn(code);
}
