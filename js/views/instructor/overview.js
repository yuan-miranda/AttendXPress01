/* Instructor overview: today's classes, class-wide numbers and students near the absence limit. */
import { esc, fmtDate, fmtTime, todayStr, plural, toMin, nowMinutes } from '../../utils.js';
import { ic } from '../../icons.js';
import { S, teacher } from '../../state.js';
import { nowDate } from '../../time.js';
import { entriesOn } from '../../schedule.js';
import { mine, key, levelOf, riskList, overallRate } from '../../attendance.js';

function todayRow(s, today) {
  const nm = nowMinutes(), live = toMin(s.start) <= nm && nm < toMin(s.end);
  const rec = S.records[key(s.code, today)]; const marked = rec ? Object.values(rec).filter(x => x.s).length : 0;
  return `<div class="class-item"><div class="class-time">${fmtTime(s.start)}<small>to ${fmtTime(s.end)}</small></div>
            <div class="class-body"><strong>${esc(s.code)} - ${esc(s.name)}</strong><small>${esc(s.room)} - ${marked}/${S.students.length} marked</small></div>
            <button class="btn small${live ? ' primary' : ''}" data-act="openSheet" data-code="${esc(s.code)}">${live ? 'Take attendance' : 'View sheet'}</button></div>`;
}

function riskRows(risk) {
  if (!risk.length) return '<div class="empty"><p>Nobody is near the limit. Great!</p></div>';
  return risk.slice(0, 12).map(r => `<div class="list-row"><div><strong>${esc(r.st.name)}</strong><small class="sub">${esc(r.sub.code)} - <span class="abs-${levelOf(r.a)}">${plural(r.a, 'absence')}</span></small></div></div>`).join('')
    + (risk.length > 12 ? `<div class="list-row"><small>+ ${risk.length - 12} more. See Reports for the full list.</small></div>` : '');
}

export function viewOverview() {
  const now = nowDate(), today = todayStr();
  const codes = new Set(mine().map(x => x.code));
  const todays = entriesOn(now.getDay()).filter(e => codes.has(e.code));
  const risk = riskList();
  const crit = risk.filter(r => r.l === 'crit').length;
  const firstCode = (mine()[0] || {}).code || '';
  const nowMin = nowMinutes();
  const live = todays.find(e => toMin(e.start) <= nowMin && nowMin < toMin(e.end));
  const target = live || todays[0] || mine()[0] || {};
  return `<section class="page">
      <button class="checkin${live ? ' open' : ''}" data-act="openSheet" data-code="${esc(target.code || '')}"><span class="checkin-tx"><strong>Take attendance</strong></span></button>
      <div class="banner"><div><h1>Overview</h1><p>${esc(fmtDate(today, true))} - BSIT 2B - ${plural(S.students.length, 'student')}${teacher ? ' - ' + esc(teacher) : ''}</p></div></div>
      <div class="stats s4">
        <div class="stat"><span class="num">${todays.length}</span><span class="cap">Classes today</span></div>
        <div class="stat"><span class="num">${overallRate()}%</span><span class="cap">Attendance</span></div>
        <div class="stat warn"><span class="num">${risk.length - crit}</span><span class="cap">Warnings</span></div>
        <div class="stat crit"><span class="num">${crit}</span><span class="cap">FDA risk</span></div>
      </div>
      <div class="card flush"><div class="card-title"><h2>Today's classes</h2></div>
        ${todays.length ? todays.map(s => todayRow(s, today)).join('')
    : `<div class="empty">${ic('party')}<p>No classes scheduled today.</p><button class="btn" data-act="openSheet" data-code="${esc(firstCode)}">Open attendance sheet anyway</button></div>`}
      </div>
      <div class="card flush"><div class="card-title"><h2>Students near the absence limit</h2></div>
        ${riskRows(risk)}
      </div></section>`;
}
