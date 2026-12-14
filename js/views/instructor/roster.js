/* The roster part of the attendance sheet: summary bar, filter chips and one row per student.
   Redrawn on its own (without a full render) after every mark, search or filter change. */
import { $, esc, plural } from '../../utils.js';
import { ic } from '../../icons.js';
import { S, ui } from '../../state.js';
import { STATUS, key, stats, levelOf, clearStatsCache } from '../../attendance.js';

const STATUS_ORDER = { undefined: 0, A: 1, L: 2, E: 3, P: 4 };   // sort: unmarked first, present last

function summary(cnt, total, riskN) {
  const done = total - cnt.none;
  const seg = (n, c) => n && total ? `<i style="width:${(n / total * 100).toFixed(2)}%;background:${c}"></i>` : '';
  const num = (n, k, c) => `<span style="color:var(${c});font-weight:600">${n} ${k}</span>`;
  const filters = [['all', 'All', total], ['unmarked', 'Not marked', cnt.none], ['absent', 'Absent', cnt.A], ['risk', 'At risk', riskN]];
  return `<div class="progress"><div class="bar">${seg(cnt.P, 'var(--p)')}${seg(cnt.L, 'var(--l-s)')}${seg(cnt.A, 'var(--a)')}${seg(cnt.E, 'var(--e)')}</div>`
    + `<small>${done}/${total} marked - ${num(cnt.P, 'P', '--p')} - ${num(cnt.L, 'L', '--l-s')} - ${num(cnt.A, 'A', '--a')} - ${num(cnt.E, 'E', '--e')}</small></div>
      <div class="chips" role="group" aria-label="Filter students">${filters.map(([k, l, n]) => `<button class="chip" data-act="rf" data-f="${k}" aria-pressed="${ui.rf === k}">${l} <b>${n}</b></button>`).join('')}</div>`;
}

function row(s, m, abs) {
  const buttons = ['P', 'L', 'A', 'E'].map(k => `<button class="${STATUS[k].cls}${m.auto && k === 'L' ? ' auto' : ''}" tabindex="-1" data-act="mark" data-sid="${esc(s.id)}" data-st="${k}" aria-pressed="${m.s === k}" aria-label="${STATUS[k].label}">`
    + `<span class="full">${STATUS[k].label}</span><span class="short">${k}</span></button>`).join('');
  return `<div class="roster-row" tabindex="0" data-sid="${esc(s.id)}">
        <div class="who"><div class="nm">${esc(s.name)}</div><div class="sid"><span>${esc(s.id)}</span><span class="abs-${levelOf(abs)}">${plural(abs, 'absence')}</span>${m.auto ? '<span class="auto-tag">auto</span>' : ''}</div></div>
        <div class="controls"><div class="seg" role="group" aria-label="Status for ${esc(s.name)}">
          ${buttons}
        </div><button class="note-btn ${m.n ? 'has' : ''}" tabindex="-1" data-act="note" data-sid="${esc(s.id)}" aria-label="Notes for ${esc(s.name)}" title="${esc(m.n || 'Add a note')}">${ic('note')}</button></div>
      </div>`;
}

export function renderRoster() {
  const box = $('#roster'); if (!box) return;
  clearStatsCache();
  const rec = S.records[key(ui.subj, ui.date)] || {};
  const mark = id => (rec[id] || {}).s;
  const abs = {}; S.students.forEach(s => { abs[s.id] = stats(s.id, [ui.subj]).A; });
  const atRisk = id => levelOf(abs[id]) !== 'ok';

  const cnt = { P: 0, L: 0, A: 0, E: 0, none: 0 };
  S.students.forEach(s => { const m = mark(s.id); if (m) cnt[m]++; else cnt.none++; });
  $('#sumBar').innerHTML = summary(cnt, S.students.length, S.students.filter(s => atRisk(s.id)).length);

  const q = ui.q.trim().toLowerCase();
  const show = s => (!q || s.name.toLowerCase().includes(q) || s.id.includes(q)) &&
    (ui.rf === 'all' || (ui.rf === 'unmarked' && !mark(s.id)) || (ui.rf === 'absent' && mark(s.id) === 'A') || (ui.rf === 'risk' && atRisk(s.id)));
  const list = S.students.filter(show).sort((a, b) => {
    if (ui.sort === 'id') return a.id.localeCompare(b.id);
    if (ui.sort === 'status') return (STATUS_ORDER[mark(a.id)] - STATUS_ORDER[mark(b.id)]) || a.name.localeCompare(b.name);
    if (ui.sort === 'risk') return (abs[b.id] - abs[a.id]) || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });
  box.innerHTML = list.length ? list.map(s => row(s, rec[s.id] || {}, abs[s.id])).join('') : '<div class="empty"><p>No students to show.</p></div>';
}
