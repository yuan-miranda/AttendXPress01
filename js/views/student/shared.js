/* Pieces shared by the student home screens (simple and full). */
import { esc, fmtTime, toMin, nowMinutes, DOW } from '../../utils.js';
import { entriesOn } from '../../schedule.js';
import { sBadge, sessionFor } from '../../attendance.js';

const SLIP_URL = 'https://sti-admission.vercel.app/';

/** The big button: Excuse, Admission slip, or Mark attendance (greyed out with a done label when there is nothing to do). */
export function checkinButton(day) {
  const { act, done, requested, excuse, lateCode, doneLabel } = day;
  if (day.closed && !lateCode) return `<button class="checkin done" data-act="openCheckin" disabled aria-disabled="true"><span class="checkin-tx"><strong>Mark attendance</strong></span></button>`;   // excuse declined: greyed out like "no class yet"
  if (excuse) {
    return `<button class="checkin excuse${excuse.sent ? ' done' : ''}" data-act="openExcuse" data-code="${esc(excuse.code)}" data-date="${excuse.date}"${excuse.sent ? ' disabled aria-disabled="true"' : ''}>`
      + `<span class="checkin-tx"><strong>${excuse.sent ? esc(excuse.label || 'Excuse sent') : 'Excuse'}</strong></span></button>`;
  }
  if (lateCode) {
    return `<a class="checkin slip" href="${SLIP_URL}" target="_blank" rel="noopener"><span class="checkin-tx"><strong>Admission slip</strong></span></a>`;
  }
  return `<button class="checkin ${act.length && !done ? 'open' : ''}${done ? ' done' : ''}" data-act="openCheckin"${done ? ' disabled aria-disabled="true"' : ''}>
        <span class="checkin-tx"><strong>${requested ? 'Request sent' : doneLabel || 'Mark attendance'}</strong></span>
      </button>`;
}

/** One of today's classes with its status tag. */
export function classRow(s, rec, now, today) {
  const nowMin = nowMinutes(now);
  let tag;
  if (rec && rec.s) tag = sBadge(rec.s, rec.auto);
  else if (sessionFor(s.code, today)) tag = '<span class="badge info">Attendance open</span>';
  else if (toMin(s.start) <= nowMin && nowMin < toMin(s.end)) tag = '<span class="badge info">Happening now</span>';
  else if (nowMin >= toMin(s.end)) tag = '<span class="badge none">No record</span>';
  else tag = '<span class="badge none">Upcoming</span>';
  return `<div class="class-item">
      <div class="class-time">${fmtTime(s.start)}<small>to ${fmtTime(s.end)}</small></div>
      <div class="class-body"><strong>${esc(s.code)} - ${esc(s.name)}</strong><small>${esc(s.room)} - ${esc(s.instructor)}</small></div>
      ${tag}</div>`;
}

export function nextClassText(now) {
  for (let i = 1; i <= 7; i++) {
    const wd = (now.getDay() + i) % 7;
    const list = entriesOn(wd);
    if (list.length) return `Next class: ${DOW[wd]}, ${list[0].code} at ${fmtTime(list[0].start)} (${esc(list[0].room)})`;
  }
  return '';
}
