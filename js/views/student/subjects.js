/* Student subjects: one ring card per subject; tapping opens its schedule and non-present log. */
import { esc, fmtDate } from '../../utils.js';
import { S, me, ui } from '../../state.js';
import { cfg } from '../../config.js';
import { schedText } from '../../schedule.js';
import { student, stats, levelOf, levelBadge, remainingText, sBadge, splitKey } from '../../attendance.js';

function ringSvg(pct, level) {
  const C = 2 * Math.PI * 36; const col = level === 'crit' ? 'var(--a)' : level === 'warn' ? 'var(--l)' : 'var(--p)';
  return '<div class="ring"><svg viewBox="0 0 90 90"><circle class="bg" cx="45" cy="45" r="36"/>'
    + `<circle class="fg" cx="45" cy="45" r="36" stroke="${col}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct / 100)).toFixed(1)}"/>`
    + `</svg><div class="pct">${pct}%</div></div>`;
}

/** Late, absent and excused days for the open card (newest first, up to 12). */
function subjectLog(s, sid) {
  const rows = [];
  for (const k in S.records) {
    const sp = splitKey(k); const m = S.records[k][sid];
    if (sp.code === s.code && m && m.s && m.s !== 'P') rows.push({ date: sp.date, s: m.s, n: m.n });
  }
  rows.sort((p, q) => q.date.localeCompare(p.date));
  const log = rows.length
    ? `<div class="subj-log">${rows.slice(0, 12).map(r => `<div class="list-row"><span>${esc(fmtDate(r.date))}${r.n ? ` <small>- ${esc(r.n)}</small>` : ''}</span>${sBadge(r.s)}</div>`).join('')}</div>`
    : '<small>No late, absent or excused records.</small>';
  return `<div class="subj-more"><small>${esc(schedText(s))} - ${esc(s.room)} - ${esc(s.instructor)}</small>
            ${log}</div>`;
}

function subjectCard(s, sid) {
  const x = stats(sid, [s.code]); const l = levelOf(x.A); const open = ui.openSubj === s.code;
  return `<article class="card subj-ring ${open ? 'open' : ''}" data-act="subjOpen" data-code="${esc(s.code)}" role="button" tabindex="0" aria-expanded="${open}">
          ${ringSvg(x.pct, l)}
          <div class="subj-info">
            <div class="subj-top"><strong>${esc(s.code)}</strong>${l !== 'ok' ? levelBadge(x.A) : ''}</div>
            <div class="sname">${esc(s.name)}</div>
            <div class="cnts"><span>${x.P} present</span><span>${x.L} late</span><span>${x.A} absent</span><span>${x.E} excused</span></div>
            <small class="left-l">${esc(remainingText(x.A))}</small>
            <small class="left-s">${x.A >= cfg.maxAbs ? 'Limit reached' : (cfg.maxAbs - x.A) + ' absences left'}</small>
          </div>
          ${open ? subjectLog(s, sid) : ''}</article>`;
}

export function viewSubjects() {
  const st = student(me);
  const list = S.subjects.slice().sort((p, q) => (q.code === ui.openSubj) - (p.code === ui.openSubj));   // open card first
  return `<section class="page"><div class="page-head"><div><h1>My subjects</h1><p>FDA limit: ${cfg.maxAbs} absences per subject. Tap a subject for details.</p></div></div>
      <div class="grid cols-2 subj-grid">${list.map(s => subjectCard(s, st.id)).join('')}</div></section>`;
}
