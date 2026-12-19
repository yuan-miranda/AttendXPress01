/* Instructor requests: pending excuse and attendance requests, plus the 20 latest decisions. */
import { esc, fmtDate } from '../../utils.js';

import { student, myExcuses } from '../../attendance.js';

function requestRow(x, actions) {
  const st = student(x.sid), checkin = x.kind === 'checkin';
  const tag = (c, t) => `<span class="badge ${c}" style="margin:0">${t}</span>`;
  const badges = `<span style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0">${tag(checkin ? 'info' : 'e', checkin ? 'Attendance' : 'Excuse')}${x.hasDoc ? tag('e', 'Document') : ''}</span>`;
  return `<div class="list-row"><div><strong>${esc(st ? st.name : x.sid)}</strong>${badges}`
    + `<small class="sub">${esc(x.subject)} - ${esc(fmtDate(x.date))}</small>`
    + `<small class="sub">"${esc(x.reason)}"</small></div>${actions}</div>`;
}

const decideButtons = x => `<div class="row-flex actions"><button class="btn small primary" data-act="approve" data-id="${x.id}">Approve</button><button class="btn small" data-act="decline" data-id="${x.id}">Decline</button></div>`;
const decisionBadge = x => `<span class="badge ${x.status === 'approved' ? 'p' : 'a'}">${x.status === 'approved' ? 'Approved' : 'Declined'}</span>`;

export function viewRequests() {
  const pending = myExcuses().filter(x => x.status === 'pending').sort((a, b) => a.createdAt - b.createdAt);
  const decided = myExcuses().filter(x => x.status !== 'pending').sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
  return `<section class="page"><div class="page-head"><div><h1>Requests</h1><p>Attendance requests mark the student Present when approved. Excuse requests mark them Excused.</p></div></div>
      <div class="card flush"><div class="card-title"><h2>Waiting for you (${pending.length})</h2></div>
        ${pending.length ? pending.map(x => requestRow(x, decideButtons(x))).join('') : '<div class="empty"><p>No pending requests.</p></div>'}</div>
      <div class="card flush"><div class="card-title"><h2>Recent decisions</h2></div>
        ${decided.length ? decided.map(x => requestRow(x, decisionBadge(x))).join('') : '<div class="empty"><p>Nothing yet.</p></div>'}</div></section>`;
}
