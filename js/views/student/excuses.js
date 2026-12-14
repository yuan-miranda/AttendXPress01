/* Student excuses: request an excuse for an absence, and see the status of past requests. */
import { esc, fmtDate } from '../../utils.js';
import { ic } from '../../icons.js';
import { S, me } from '../../state.js';
import { student, excusable } from '../../attendance.js';

const STATUS_BADGE = { approved: ['p', 'Approved'], declined: ['a', 'Declined'], pending: ['l', 'Pending'] };

function requestRow(x) {
  const [cls, label] = STATUS_BADGE[x.status] || STATUS_BADGE.pending;
  return `<div class="list-row"><div><strong>${x.kind === 'checkin' ? 'Attendance request - ' : ''}${esc(x.subject)} - ${esc(fmtDate(x.date))}</strong><br><small>${esc(x.reason)}${x.hasDoc ? ' - Will submit document' : ''}</small></div>
        <span class="badge ${cls}">${label}</span></div>`;
}

export function viewExcuses() {
  const st = student(me);
  const mine = S.excuses.filter(x => x.sid === st.id).sort((a, b) => b.createdAt - a.createdAt);
  const absences = excusable(st.id);
  const form = absences.length ? `<form data-form="excuse" class="stack">
        <label class="field"><span class="lbl">Which absence?</span><select name="ab" required>
          ${absences.map(a => `<option value="${esc(a.code)}|${a.date}">${esc(fmtDate(a.date))} - ${esc(a.code)}</option>`).join('')}</select></label>
        <label class="field"><span class="lbl">Reason</span><textarea name="reason" required maxlength="300" placeholder="Example: I was sick and went to the clinic."></textarea></label>
        <label class="row-flex"><input type="checkbox" name="doc"> <span>I will submit a medical certificate or letter</span></label>
        <button class="btn primary" type="submit">Send request</button></form>`
    : `<div class="empty">${ic('party')}<p>You have no absences to excuse. Nice!</p></div>`;
  return `<section class="page"><div class="page-head"><div><h1>Excuse requests</h1><p>Missed class for a valid reason? Send your instructor a request here.</p></div></div>
      <div class="card">${form}</div>
      <div class="card flush"><div class="card-title"><h2>My requests</h2></div>
      ${mine.length ? mine.map(requestRow).join('') : '<div class="empty"><p>No requests yet.</p></div>'}</div></section>`;
}
