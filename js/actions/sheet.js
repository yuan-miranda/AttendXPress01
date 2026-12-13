/* Attendance sheet actions: marking, mark all, notes, QR sessions, finish & save, keyboard marking. */
import { $, $$, esc, uid, fmtDate, todayStr, plural } from '../utils.js';
import { S, ui, save } from '../state.js';
import { cfg } from '../config.js';
import { key, student, markOf, sessionFor, setMark } from '../attendance.js';
import { toast, openModal, closeModal, modalHead, confirmModal } from '../ui.js';
import { render } from '../render.js';
import { sheetGate } from '../views/instructor/sheet.js';
import { renderRoster } from '../views/instructor/roster.js';

/** Shows "Finish & save" once the sheet has any mark. */
function updateFinishRow() {
  const hasAny = !!S.records[key(ui.subj, ui.date)];
  ui.attDirty = hasAny;
  const fr = $('#finishRow'); if (fr) fr.style.display = hasAny ? '' : 'none';
}

/** Blocks sheet edits before the class starts (toast explains why). */
function gated() { const g = sheetGate(ui.subj, ui.date); if (g) toast(g); return !!g; }

/** Six digits that are easy to read aloud: each half is like 333, 500 or 470. */
function sessionCode(used) {
  const rnd = n => { const a = new Uint32Array(1); (window.crypto || { getRandomValues: x => { x[0] = Math.random() * 4e9; } }).getRandomValues(a); return a[0] % n; };
  const half = min1 => {
    const k = rnd(10);
    if (k < 2) { const d = min1 + rnd(10 - min1); return `${d}${d}${d}`; }
    if (k < 4) return `${min1 + rnd(10 - min1)}00`;
    return `${min1 + rnd(10 - min1)}${rnd(10)}0`;
  };
  let code;
  do { code = half(1) + half(0); } while (used.has(code));
  return code;
}

export const actions = {
  showAllSubj: () => { ui.all = true; render(); },
  openSheet: el => { ui.subj = el.dataset.code; ui.date = todayStr(); ui.all = false; ui.view = 'sheet'; render(); window.scrollTo(0, 0); },
  rf: el => { ui.rf = el.dataset.f; renderRoster(); },
  mark: el => { setMark(ui.subj, ui.date, el.dataset.sid, el.dataset.st); updateFinishRow(); renderRoster(); },
  markAll: () => {
    if (gated()) return;
    const k = key(ui.subj, ui.date); const rec = S.records[k] || (S.records[k] = {});
    let n = 0;
    S.students.forEach(s => { if (!rec[s.id] || !rec[s.id].s) { rec[s.id] = Object.assign({}, rec[s.id], { s: 'P' }); n++; } });
    if (!n) {   // everyone already marked: pressing again clears the Present marks
      let cleared = 0;
      S.students.forEach(s => { if (rec[s.id] && rec[s.id].s === 'P') { if (rec[s.id].n) delete rec[s.id].s; else delete rec[s.id]; cleared++; } });
      if (!Object.keys(rec).length) delete S.records[k];
      updateFinishRow(); save(); renderRoster();
      toast(cleared ? `Cleared ${plural(cleared, 'present mark')}.` : 'Everyone is already marked.');
      return;
    }
    ui.attDirty = true; const fr = $('#finishRow'); if (fr) fr.style.display = '';
    save(); renderRoster();
    toast(`Marked ${plural(n, 'student')} present. Anyone you already marked was kept.`, 'ok');
  },
  note: el => {
    const sid = el.dataset.sid, st = student(sid), m = markOf(ui.subj, ui.date, sid) || {};
    openModal(`${modalHead('Note')}<form data-form="note" class="stack"><input type="hidden" name="sid" value="${esc(sid)}">
        <p><strong>${esc(st.name)}</strong><br><small>${esc(ui.subj)} - ${esc(fmtDate(ui.date))}</small></p>
        <label class="field"><span class="lbl">Reason or remark (example: medical certificate, school event)</span><textarea name="n" maxlength="200">${esc(m.n || '')}</textarea></label>
        <div class="actions"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save note</button></div></form>`);
  },
  startSession: () => {
    if (gated()) return;
    S.sessions = S.sessions.filter(s => s.expiresAt > Date.now() && s.subject !== ui.subj);
    const code = sessionCode(new Set(S.sessions.map(s => s.code)));
    S.sessions.push({ id: uid(), code, subject: ui.subj, date: ui.date, startedAt: Date.now(), expiresAt: Date.now() + cfg.sessionMin * 60000 });
    save(); render(); toast('Check-in is open. Show the QR or code to the class.', 'ok');
  },
  extend: () => { const s = sessionFor(ui.subj, ui.date); if (s) { s.expiresAt += 5 * 60000; save(); render(); } },
  endSession: () => {
    // keep a copy of the QR panel on screen so it can animate away after the re-render
    const el = $('.session'), reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const idx = el ? Array.prototype.indexOf.call(el.parentNode.children, el) : -1;
    const ghost = el && !reduce ? el.cloneNode(true) : null;
    if (ghost) { ghost.style.maxHeight = el.offsetHeight + 'px'; ghost.classList.remove('enter'); }
    S.sessions = S.sessions.filter(s => !(s.subject === ui.subj && s.date === ui.date)); save(); render(); toast('Check-in closed.');
    if (ghost) {
      const page = $('#main .page'); if (!page) return;
      page.insertBefore(ghost, page.children[idx] || null);
      void ghost.offsetHeight; ghost.classList.add('leaving');
      setTimeout(() => ghost.remove(), 420);
    }
  },
  editSheet: () => { ui.editing = true; ui.attDirty = true; render(); },
  finish: () => {
    const k = key(ui.subj, ui.date); const rec = S.records[k] || {};
    const unmarked = S.students.filter(s => !rec[s.id] || !rec[s.id].s);
    const done = () => {
      const r = S.records[k] || (S.records[k] = {});
      unmarked.forEach(s => { r[s.id] = Object.assign({}, r[s.id], { s: 'A' }); });
      S.sessions = S.sessions.filter(s => !(s.subject === ui.subj && s.date === ui.date));
      if (!Object.keys(r).length) delete S.records[k];
      S.saved = S.saved || {}; S.saved[k] = true;
      ui.attDirty = false; ui.editing = false;
      save(); render(); toast('Attendance saved.', 'ok');
    };
    if (unmarked.length) confirmModal(`${plural(unmarked.length, 'student')} not marked yet. They will be marked <strong>Absent</strong>. Continue?`, 'Mark absent & save', done);
    else done();
  }
};

export const forms = {
  note: f => {
    const sid = f.sid.value; const k = key(ui.subj, ui.date); const rec = S.records[k] || (S.records[k] = {});
    const n = f.n.value.trim(); const cur = rec[sid] || {};
    if (n) rec[sid] = Object.assign({}, cur, { n }); else { delete cur.n; if (cur.s) rec[sid] = cur; else delete rec[sid]; }
    if (!Object.keys(rec).length) delete S.records[k];
    save(); closeModal(); renderRoster(); toast('Note saved.', 'ok');
  }
};

/** Keyboard marking on a focused roster row: P / L / A / E, arrows move between rows. */
export function rosterKey(e, row) {
  const sid = row.dataset.sid; const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (k === 'P' || k === 'L' || k === 'A' || k === 'E') {
    e.preventDefault();
    if (sheetGate(ui.subj, ui.date)) return;
    setMark(ui.subj, ui.date, sid, k); renderRoster();
    const nr = $$('.roster-row').find(r => r.dataset.sid === sid); if (nr) nr.focus();
  } else if (k === 'ArrowDown' || k === 'ArrowUp') {
    e.preventDefault();
    const n = k === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling;
    if (n && n.classList.contains('roster-row')) n.focus();
  }
}
