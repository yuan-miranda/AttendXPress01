/* Student home (full view): button, greeting, decisions, absence warnings, stats and today's classes. */
import { esc, fmtDate, givenName, plural } from '../../utils.js';
import { ic } from '../../icons.js';
import { S, me, phoneQuery } from '../../state.js';
import { student, stats, levelOf, remainingText, unseenDecisions, markOf } from '../../attendance.js';
import { studentDay } from '../../checkin.js';
import { checkinButton, classRow, nextClassText } from './shared.js';

function decisionNotice(x) {
  const ok = x.status === 'approved', kind = x.kind === 'checkin' ? 'Check-in request' : 'Excuse request';
  const result = ok ? (x.kind === 'checkin' ? '. You are marked Present.' : '. You are marked Excused.') : '. Your instructor declined it.';
  return `<div class="notice ${ok ? 'info' : 'crit'}" data-act="nav" data-view="excuses" style="cursor:pointer">${ic(ok ? 'check' : 'alert')}<div><strong>${kind} ${x.status}</strong><br>${esc(x.subject)} - ${esc(fmtDate(x.date))}${result}</div></div>`;
}

function absenceNotice({ s, st }) {
  const l = levelOf(st.A);
  return `<div class="notice ${l === 'crit' ? 'crit' : 'warn'}">${ic('alert')}<div><strong>${esc(s.code)} - ${l === 'crit' ? 'FDA risk' : 'Warning'}</strong><br>You have ${plural(st.A, 'absence')}. ${esc(remainingText(st.A))}</div></div>`;
}

export function viewHome() {
  const st = student(me), day = studentDay(st), { now, today, todays } = day;
  const overall = stats(st.id, null);
  const alerts = S.subjects.map(s => ({ s, st: stats(st.id, [s.code]) })).filter(x => levelOf(x.st.A) !== 'ok');
  return `<section class="page">
      ${checkinButton(day)}
      <div class="banner">
        <div><h1>Hi, ${esc(givenName(st.name))}!</h1>
        <p>${esc(fmtDate(today, true))}</p></div>
      </div>
      ${unseenDecisions().map(decisionNotice).join('')}
      ${alerts.map(absenceNotice).join('')}
      <div class="stats">
        <div class="stat"><span class="num">${overall.pct}%</span><span class="cap">Attendance</span></div>
        <div class="stat"><span class="num">${overall.A}</span><span class="cap">Absences</span></div>
        <div class="stat"><span class="num">${overall.L}</span><span class="cap">Times late</span></div>
      </div>
      <div class="card flush">
        <div class="card-title"><h2>Today's classes</h2></div>
        ${todays.length ? todays.map(s => classRow(s, markOf(s.code, today, st.id), now, today)).join('')
    : `<div class="empty">${ic('party')}<p>No classes today. Enjoy your day!</p><small>${nextClassText(now)}</small></div>`}
      </div>
      ${phoneQuery.matches ? '<button type="button" class="link-btn sv-toggle" data-act="simpleView">Simplified</button>' : ''}
    </section>`;
}
