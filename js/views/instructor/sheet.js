/* Instructor attendance sheet: subject + date picker, QR attendance session and the roster.
   A sheet is editable only once the class has started; past dates are locked (Edit unlocks a
   saved sheet for today). The roster itself is drawn by renderRoster() so marking stays fast. */
import { esc, parse, todayStr, fmtDate, fmtTime, minToTime, toMin, nowMinutes, DOW } from '../../utils.js';
import { ic } from '../../icons.js';
import { ui } from '../../state.js';
import { slotsOf, hasDay, schedText } from '../../schedule.js';
import { mine, subject, sessionFor } from '../../attendance.js';
import { qrSvg, checkinUrl } from '../../qr.js';

/** Why attendance for code on date cannot be taken yet (no class that day, future date, class not started), or null. */
export function sheetGate(code, date) {
  const today = todayStr(), sb = subject(code);
  if (!sb || date < today) return null;
  const wd = parse(date).getDay();
  const starts = slotsOf(sb).filter(x => x.d === wd).map(x => toMin(x.start)).sort((a, b) => a - b);
  if (!starts.length) return `${code} has no class on ${DOW[wd]}.`;
  if (date > today) return `Attendance opens when ${code} starts on ${fmtDate(date)}.`;
  return nowMinutes() < starts[0] ? `Attendance opens when ${code} starts at ${fmtTime(minToTime(starts[0]))}.` : null;
}

function sessionPanel(sess) {
  return `<div class="card session no-print">
      <div class="qr">${qrSvg(/^https?:$/.test(location.protocol) ? checkinUrl(sess.code) : sess.code)}</div>
      <div class="stack">
        <div class="code" aria-label="Class code">${sess.code.slice(0, 2)} ${sess.code.slice(2)}</div>
        <div>Closes in <span class="countdown" data-expires="${sess.expiresAt}"></span></div>
        <div class="row-flex"><button class="btn small" data-act="extend">+5 min</button><button class="btn small danger" data-act="endSession">Close attendance</button></div>
      </div></div>`;
}

const pageHead = '<div class="page-head"><div><h1>Attendance</h1><p>Tap a status for each student. It saves right away.</p></div></div>';
const dateField = today => `<label class="field"><span class="lbl">Date</span><input type="date" data-ui="date" value="${ui.date}" max="${today}"></label>`;
const SORTS = [['name', 'Sort: Name'], ['id', 'Sort: ID number'], ['status', 'Sort: Status'], ['risk', 'Sort: Most absences']];

export function viewSheet() {
  if (!mine().length) return '<section class="page"><div class="card empty"><p>No subjects yet. Add one in the Class tab.</p></div></section>';
  const today = todayStr();
  const wd = parse(ui.date).getDay(), meetsToday = mine().filter(x => hasDay(x, wd));
  if (!meetsToday.length && !ui.all) {
    return `<section class="page">
      ${pageHead}
      <div class="card no-print"><div class="filters">${dateField(today)}</div></div>
      <div class="card empty">${ic('party')}<p>No classes on ${esc(fmtDate(ui.date))}.</p><button class="btn" data-act="showAllSubj">Show all subjects anyway</button></div></section>`;
  }
  const sub = subject(ui.subj);
  const sess = sessionFor(ui.subj, ui.date);
  const isPast = ui.date < today;
  const gate = sheetGate(ui.subj, ui.date);
  const locked = isPast || !!gate;
  const choices = ui.all ? mine() : mine().filter(x => x.code === ui.subj || hasDay(x, wd));
  const notice = gate ? gate : !hasDay(sub, wd) ? `${sub.code} does not usually meet on ${DOW[wd]}. You can still take attendance.` : '';
  return `<section class="page">
      ${pageHead}
      <div class="card no-print"><div class="filters">
        <label class="field wide"><span class="lbl">Subject</span><select data-ui="subj">${choices.map(s => `<option value="${esc(s.code)}" ${s.code === ui.subj ? 'selected' : ''}>${esc(s.code)} - ${esc(s.name)}</option>`).join('')}</select></label>
        ${dateField(today)}
        <div class="meta" style="gap:2px;justify-content:flex-end;margin-left:auto;text-align:right"><small>${esc(schedText(sub))}</small><small>${esc(sub.room)} - ${esc(sub.instructor)}</small></div>
      </div>
      ${notice ? `<div class="notice info" style="margin-top:10px">${ic('alert')}<div>${esc(notice)}</div></div>` : ''}
      </div>
      ${sess ? sessionPanel(sess) : ''}
      <div class="card">
        <div class="toolbar no-print">
          <div class="search">${ic('search')}<input type="search" id="q" placeholder="Search name or ID" value="${esc(ui.q)}" aria-label="Search students"></div>
          <select data-ui="sort" aria-label="Sort students">
            ${SORTS.map(([v, l]) => `<option value="${v}" ${ui.sort === v ? 'selected' : ''}>${l}</option>`).join('\n            ')}
          </select>
          <button class="btn" data-act="markAll" ${locked ? 'disabled' : ''}>${ic('check')} Mark all present</button>
          ${ui.date === today && !sess && !locked ? `<button class="btn gold" data-act="startSession">${ic('qr')} Start QR attendance</button>` : ''}
        </div>
        <div class="hint no-print">Tip: click a student's row, then press P, L, A or E. Arrow keys move up and down.</div>
        <div class="sumbar" id="sumBar"></div>
        <div class="roster${locked ? ' locked' : ''}" id="roster"></div>
      </div></section>`;
}
