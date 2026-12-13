/* Student attendance history: month calendar (worst status per day) and a list of every mark. */
import { esc, pad, fmtDate, todayStr, DOW } from '../../utils.js';
import { ic } from '../../icons.js';
import { S, me, ui } from '../../state.js';
import { student, subject, STATUS, sBadge, splitKey, dayStatus } from '../../attendance.js';

function calendarCells(sid, codes, y, m) {
  const first = new Date(y, m - 1, 1), daysIn = new Date(y, m, 0).getDate(), today = todayStr();
  let cells = '';
  for (let i = 0; i < first.getDay(); i++) cells += '<div class="day out"></div>';
  for (let d = 1; d <= daysIn; d++) {
    const ds = `${y}-${pad(m)}-${pad(d)}`; const s = dayStatus(sid, ds, codes);
    cells += `<div class="day ${s ? STATUS[s].cls : ''} ${ds === today ? 'today' : ''}" title="${s ? STATUS[s].label : ''}">${d}</div>`;
  }
  return cells;
}

export function viewHistory() {
  const st = student(me);
  const codes = ui.histSubj === 'all' ? S.subjects.map(s => s.code) : [ui.histSubj];
  const [y, m] = ui.histMonth.split('-').map(Number);
  const list = [];
  for (const k in S.records) {
    const { date, code } = splitKey(k); const mk = S.records[k][st.id];
    if (mk && mk.s && codes.includes(code)) list.push({ date, code, s: mk.s, n: mk.n });
  }
  list.sort((a, b) => b.date.localeCompare(a.date) || a.code.localeCompare(b.code));
  const chip = (code, label) => `<button class="chip" data-act="histSubj" data-code="${esc(code)}" aria-pressed="${ui.histSubj === code}">${esc(label)}</button>`;
  const legend = Object.keys(STATUS).map(k => `<span><i style="background:var(--${STATUS[k].cls}-bg);border:1px solid var(--${STATUS[k].cls})"></i>${STATUS[k].label}</span>`).join('');
  const rows = list.slice(0, 80).map(r => `<div class="list-row"><div><strong>${esc(fmtDate(r.date))}</strong><br><small>${esc(r.code)} - ${esc((subject(r.code) || {}).name || '')}${r.n ? ' - ' + esc(r.n) : ''}</small></div>${sBadge(r.s)}</div>`).join('');
  return `<section class="page"><div class="page-head"><div><h1>My attendance history</h1><p>Every day you were marked in class.</p></div></div>
      <div class="chips" role="group" aria-label="Filter by subject">
        ${chip('all', 'All')}
        ${S.subjects.map(s => chip(s.code, s.code)).join('')}
      </div>
      <div class="card stack">
        <div class="row-flex"><button class="icon-btn" data-act="histPrev" aria-label="Previous month">${ic('left')}</button>
          <strong class="spacer" style="text-align:center">${new Date(y, m - 1, 1).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</strong>
          <button class="icon-btn" data-act="histNext" aria-label="Next month">${ic('right')}</button></div>
        <div class="cal">${DOW.map(d => `<div class="dow">${d}</div>`).join('')}${calendarCells(st.id, codes, y, m)}</div>
        <div class="legend">${legend}</div>
      </div>
      <div class="card flush">${list.length ? rows : '<div class="empty"><p>No records yet.</p></div>'}</div></section>`;
}
