/* Class page: the subjects and the student list. Only an admin can add, edit or remove them; instructors just see them. */
import { esc, plural } from '../../utils.js';
import { ic } from '../../icons.js';
import { S } from '../../state.js';
import { mine } from '../../attendance.js';
import { schedText } from '../../schedule.js';
import { acct } from '../../accounts.js';

const isAdmin = () => !!acct && acct.role === 'admin';

function subjectRow(s) {
  const btn = (act, icon, label) => `<button class="icon-btn" data-act="${act}" data-code="${esc(s.code)}" aria-label="${label} ${esc(s.code)}">${ic(icon)}</button>`;
  return `<div class="list-row"><div class="row-flex" style="flex-wrap:nowrap"><span class="dot" style="background:${esc(s.color || '#0057B8')}"></span>`
    + `<div><strong>${esc(s.code)} - ${esc(s.name)}</strong><br><small>${esc(schedText(s))} - ${esc(s.room)} - ${esc(s.instructor)}</small></div></div>
          ${isAdmin() ? `<div class="row-flex" style="flex-wrap:nowrap">${btn('editSubject', 'edit', 'Edit')}${btn('delSubject', 'trash', 'Delete')}</div>` : ''}</div>`;
}

function studentRow(s) {
  return `<div class="list-row"><div class="who"><strong>${esc(s.name)}</strong><br><small>${esc(s.id)}</small></div>
          ${isAdmin() ? `<button class="icon-btn" data-act="delStudent" data-sid="${esc(s.id)}" aria-label="Remove ${esc(s.name)}">${ic('trash')}</button>` : ''}</div>`;
}

export function viewClass() {
  const students = S.students.slice().sort((a, b) => a.name.localeCompare(b.name));
  return `<section class="page"><div class="page-head"><div><h1>Class</h1><p>BSIT 2B - ${plural(S.students.length, 'student')} - ${plural(mine().length, 'subject')}</p></div></div>
      <div class="card flush"><div class="card-title"><h2>Subjects</h2>${isAdmin() ? `<button class="btn small primary" data-act="addSubject">${ic('plus')} Add subject</button>` : ''}</div>
        ${mine().map(subjectRow).join('') || '<div class="empty"><p>No subjects.</p></div>'}
      </div>
      ${isAdmin() ? `<div class="card flush"><div class="card-title"><h2>Add a student</h2><button class="btn small primary" type="submit" form="addStudentForm">${ic('plus')} Add student</button></div>
        <form id="addStudentForm" data-form="addStudent" class="add-form">
          <label class="field"><span class="lbl">Student ID</span><input type="text" name="id" required placeholder="02000123456" pattern="[0-9A-Za-z\\-]{4,20}"></label>
          <label class="field"><span class="lbl">Name (Last, First M.)</span><input type="text" name="name" required placeholder="Miranda, Yuan Ezekiel A."></label>
        </form></div>` : ''}
      <div class="card flush"><div class="card-title"><h2>Students</h2></div>
        ${students.map(studentRow).join('') || '<div class="empty"><p>No students yet.</p></div>'}
      </div></section>`;
}
