/* AttendXPress - attendance app for BSIT 2B, STI College Baliuag.
   Entry point: loads state, wires the page-wide event handlers, starts the clock and live sync.
   All clicks go through data-act="name" (actions/), all forms through data-form="name". */
import { $, todayStr, parse, lsGet, lsSet } from './utils.js';
import { ic } from './icons.js';
import { S, ui, phoneQuery, initState, setRole, setPendingCode } from './state.js';
import { hasDay } from './schedule.js';
import { closeModal, modalOpen } from './ui.js';
import { render } from './render.js';
import { renderRoster } from './views/instructor/roster.js';
import { startClock } from './clock.js';
import { initDeck } from './deck.js';
import { startSync } from './sync.js';
import { actions, forms, rosterKey } from './actions/index.js';

function onClick(e) {
  if (e.target.id === 'modal') { closeModal(); return; }   // backdrop
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = actions[el.dataset.act]; if (fn) fn(el, e);
}

function onSubmit(e) {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const fn = forms[f.dataset.form]; if (fn) fn(f);
}

/** <select data-ui="key"> / <input data-ui="key"> write straight into ui[key]. */
function onChange(e) {
  const k = e.target.dataset && e.target.dataset.ui; if (!k) return;
  ui[k] = e.target.value || (k === 'date' || k === 'repDate' ? todayStr() : '');
  if (k === 'date') {   // new date: show only that day's subjects, keep the current one if it meets
    ui.all = false;
    const day = S.subjects.filter(x => hasDay(x, parse(ui.date).getDay()));
    if (day.length && !day.some(x => x.code === ui.subj)) ui.subj = day[0].code;
  }
  render();
}

function onInput(e) {
  if (e.target.id === 'q') { ui.q = e.target.value; renderRoster(); }
}

function onKeydown(e) {
  if (e.key === 'Escape' && modalOpen()) { closeModal(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.subj-ring, th.sortable')) { e.preventDefault(); e.target.click(); return; }
  const row = e.target.closest && e.target.closest('.roster-row');
  if (row && !e.ctrlKey && !e.metaKey && !e.altKey) rosterKey(e, row);
}

function init() {
  initState();
  initDeck();
  document.addEventListener('click', onClick);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  document.addEventListener('keydown', onKeydown);

  $('#btnSide').innerHTML = ic('menu');
  $('#btnSide').dataset.act = 'toggleSide';
  $('#btnSettings').innerHTML = ic('sliders');
  if (lsGet('localStorage', 'attendxpress.collapsed')) $('#app').classList.add('collapsed');

  // Opened from a check-in QR: remember the code, switch to the student view, clean the URL.
  const m = /[?&]code=(\d{6})/.exec(location.search);
  if (m) {
    setPendingCode(m[1]); setRole('student'); lsSet('sessionStorage', 'axp.role', 'student');
    try { history.replaceState(null, '', location.href.split('?')[0]); } catch { /* ignore */ }
  }

  render();
  startSync();
  if (phoneQuery.addEventListener) phoneQuery.addEventListener('change', () => render());
  startClock();
}

init();
