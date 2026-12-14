/* Attendance sheet actions: marking, mark all, notes, QR sessions, keyboard marking. */
import { $, $$, esc, uid, fmtDate, todayStr, plural } from '../utils.js';
import { S, ui, save } from '../state.js';
import { cfg } from '../config.js';
import { nowMs } from '../time.js';
import { key, student, markOf, sessionFor, setMark, sessionCode, subjectEndMs } from '../attendance.js';
import { toast, openModal, modalHead } from '../ui.js';
import { render } from '../render.js';
import { sheetGate } from '../views/instructor/sheet.js';
import { renderRoster } from '../views/instructor/roster.js';

/** Blocks sheet edits before the class starts (toast explains why). */
function gated() { const g = sheetGate(ui.subj, ui.date); if (g) toast(g); return !!g; }


export const actions = {
  showAllSubj: () => { ui.all = true; render(); },
  openSheet: el => { ui.subj = el.dataset.code; ui.date = todayStr(); ui.all = false; ui.view = 'sheet'; render(); window.scrollTo(0, 0); },
  rf: el => { ui.rf = el.dataset.f; renderRoster(); },
  mark: el => { setMark(ui.subj, ui.date, el.dataset.sid, el.dataset.st); renderRoster(); },
  markAll: () => {
    if (gated()) return;
    const k = key(ui.subj, ui.date); const rec = S.records[k] || (S.records[k] = {});
    let n = 0;
    S.students.forEach(s => { if (!rec[s.id] || !rec[s.id].s || rec[s.id].auto) { rec[s.id] = Object.assign({}, rec[s.id], { s: 'P' }); delete rec[s.id].auto; n++; } });
    if (!n) {   // everyone already marked: pressing again clears the Present marks
      let cleared = 0;
      S.students.forEach(s => { if (rec[s.id] && rec[s.id].s === 'P') { if (rec[s.id].n) delete rec[s.id].s; else delete rec[s.id]; cleared++; } });
      if (!Object.keys(rec).length) delete S.records[k];
      save(); renderRoster();
      toast(cleared ? `Cleared ${plural(cleared, 'present mark')}.` : 'Everyone is already marked.');
      return;
    }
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
    const end = subjectEndMs(ui.subj, ui.date);
    if (end && nowMs() >= end) { toast(`${ui.subj} has already ended, so attendance can't be opened.`); return; }
    S.sessions = S.sessions.filter(s => s.expiresAt > nowMs() && s.subject !== ui.subj);
    const code = sessionCode();
    S.sessions.push({ id: uid(), code, subject: ui.subj, date: ui.date, startedAt: nowMs(), expiresAt: Math.min(nowMs() + cfg.sessionMin * 60000, end || Infinity) });
    save(); render(); toast('Attendance is open. Show the QR or code to the class.', 'ok');
  },
  extend: () => {
    const s = sessionFor(ui.subj, ui.date); if (!s) return;
    const end = subjectEndMs(ui.subj, ui.date) || Infinity;
    if (s.expiresAt >= end) { toast(`Attendance can't stay open past the end of ${ui.subj}.`); return; }
    s.expiresAt = Math.min(s.expiresAt + 5 * 60000, end); save(); render();
  },
  endSession: () => {
    // keep a copy of the QR panel on screen so it can animate away after the re-render
    const el = $('.session'), reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const idx = el ? Array.prototype.indexOf.call(el.parentNode.children, el) : -1;
    const ghost = el && !reduce ? el.cloneNode(true) : null;
    if (ghost) { ghost.style.maxHeight = el.offsetHeight + 'px'; ghost.classList.remove('enter'); }
    S.sessions = S.sessions.filter(s => !(s.subject === ui.subj && s.date === ui.date)); save(); render(); toast('Attendance closed.');
    if (ghost) {
      const page = $('#main .page'); if (!page) return;
      page.insertBefore(ghost, page.children[idx] || null);
      void ghost.offsetHeight; ghost.classList.add('leaving');
      setTimeout(() => ghost.remove(), 420);
    }
  }
};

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
