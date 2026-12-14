/* Instructor actions outside the sheet: requests, reports and the class page. */
import { $, $$, esc } from '../utils.js';
import { S, ui, save } from '../state.js';
import { COLORS } from '../seed.js';
import { key, splitKey, student, subject } from '../attendance.js';
import { toast, closeModal, confirmModal } from '../ui.js';
import { render } from '../render.js';
import { exportCsv } from '../views/instructor/reports.js';
import { subjectForm, slotRow, nextSlot, readSlots } from '../modals/subject.js';

/** Approve or decline a request. Approving marks Present (attendance) or Excused and opens that sheet. */
function resolveRequest(id, ok) {
  const x = S.excuses.find(e => e.id === id); if (!x) return;
  x.status = ok ? 'approved' : 'declined'; x.seen = false;
  const checkin = x.kind === 'checkin';
  if (ok) {
    const k = key(x.subject, x.date); const rec = S.records[k] || (S.records[k] = {});
    rec[x.sid] = checkin ? { s: 'P', n: 'Attendance request approved' } : { s: 'E', n: 'Excused: ' + x.reason };
    ui.subj = x.subject; ui.date = x.date; ui.all = true;
  }
  save(); render();
  toast(ok ? `Approved. Marked ${checkin ? 'Present' : 'Excused'} in ${x.subject}.` : 'Request declined.', ok ? 'ok' : '');
}

export const actions = {
  approve: el => resolveRequest(el.dataset.id, true),
  decline: el => resolveRequest(el.dataset.id, false),

  // reports: click a column to sort; numbers sort high-first, text A-Z; a third click clears
  repSort: el => {
    const k = el.dataset.k, first = (k === 'id' || k === 'name') ? 1 : -1;
    if (ui.repSortK !== k) { ui.repSortK = k; ui.repSortDir = first; }
    else if (ui.repSortDir === first) ui.repSortDir = -first;
    else { ui.repSortK = null; ui.repSortDir = 1; }
    render();
  },
  exportCsv,
  print: () => window.print(),

  addSubject: () => subjectForm(null),
  editSubject: el => subjectForm(subject(el.dataset.code)),
  addSlot: () => {
    const box = $('#slots'); if (!box) return;
    const rows = $$('.slot-row', box);
    box.insertAdjacentHTML('beforeend', slotRow(nextSlot(rows[rows.length - 1])));
  },
  delSlot: el => {
    const box = $('#slots');
    if (box && $$('.slot-row', box).length > 1) el.closest('.slot-row').remove(); else toast('A subject needs at least one time.', 'err');
  },
  delSubject: el => {
    const code = el.dataset.code;
    confirmModal(`Delete <strong>${esc(code)}</strong> and all of its attendance records? This cannot be undone.`, 'Delete', () => {
      S.subjects = S.subjects.filter(s => s.code !== code);
      Object.keys(S.records).forEach(k => { if (splitKey(k).code === code) delete S.records[k]; });
      S.sessions = S.sessions.filter(s => s.subject !== code); S.excuses = S.excuses.filter(x => x.subject !== code);
      save(); render(); toast('Subject deleted.');
    }, true);
  },
  delStudent: el => {
    const st = student(el.dataset.sid);
    confirmModal(`Remove <strong>${esc(st.name)}</strong> from BSIT 2B? Their attendance records will be deleted too.`, 'Remove', () => {
      S.students = S.students.filter(s => s.id !== st.id);
      for (const k in S.records) { delete S.records[k][st.id]; if (!Object.keys(S.records[k]).length) delete S.records[k]; }
      S.excuses = S.excuses.filter(x => x.sid !== st.id);
      save(); render(); toast('Student removed.');
    }, true);
  }
};

export const forms = {
  addStudent: f => {
    const id = f.id.value.trim(); const name = f.name.value.trim().replace(/\s+/g, ' ');
    if (S.students.some(s => s.id === id)) { toast('That student ID already exists.', 'err'); return; }
    S.students.push({ id, name }); save(); render(); toast('Student added.', 'ok');
  },
  subject: f => {
    const orig = f.orig.value; const code = f.code.value.trim().toUpperCase();
    const { slots, error } = readSlots(f);
    if (error) { toast(error, 'err'); return; }
    if (!orig && subject(code)) { toast('That course code already exists.', 'err'); return; }
    const obj = { code, name: f.name.value.trim(), instructor: f.instructor.value.trim(), room: f.room.value.trim(), slots };
    if (orig) { const o = subject(orig); delete o.days; delete o.start; delete o.end; Object.assign(o, obj); }
    else { obj.color = COLORS[S.subjects.length % COLORS.length]; S.subjects.push(obj); }
    save(); closeModal(); render(); toast('Subject saved.', 'ok');
  }
};
