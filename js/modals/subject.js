/* Add / edit subject modal with a schedule editor (any number of day + time rows). */
import { esc, toMin, minToTime, DOW } from '../utils.js';
import { ic } from '../icons.js';
import { slotsOf } from '../schedule.js';
import { openModal, modalHead } from '../ui.js';
import { teacher } from '../state.js';

const WEEK = [1, 2, 3, 4, 5, 6, 0];   // Mon..Sun

export const slotRow = x => '<div class="slot-row">'
  + `<select name="sd" aria-label="Day">${WEEK.map(d => `<option value="${d}" ${d === x.d ? 'selected' : ''}>${DOW[d]}</option>`).join('')}</select>`
  + `<input type="time" name="ss" required value="${x.start}" aria-label="Start">`
  + `<input type="time" name="se" required value="${x.end}" aria-label="End">`
  + `<button type="button" class="icon-btn" data-act="delSlot" aria-label="Remove time">${ic('x')}</button></div>`;

/** A new row that starts where the last one ends and lasts two hours. */
export function nextSlot(last) {
  const d = last ? +last.querySelector('[name=sd]').value : 1, start = last ? last.querySelector('[name=se]').value : '08:00';
  return { d, start, end: minToTime(Math.min(toMin(start) + 120, 23 * 60 + 59)) };
}

/** Reads and checks the schedule rows. Returns { slots } or { error }. */
export function readSlots(form) {
  const slots = Array.from(form.querySelectorAll('.slot-row')).map(r => ({ d: +r.querySelector('[name=sd]').value, start: r.querySelector('[name=ss]').value, end: r.querySelector('[name=se]').value }));
  if (!slots.length) return { error: 'Add at least one class time.' };
  if (slots.some(x => !x.start || !x.end || toMin(x.end) <= toMin(x.start))) return { error: 'End time must be after the start time.' };
  const overlap = (x, y) => y.d === x.d && toMin(x.start) < toMin(y.end) && toMin(y.start) < toMin(x.end);
  if (slots.some((x, i) => slots.some((y, k) => k > i && overlap(x, y)))) return { error: 'Two times on the same day overlap.' };
  return { slots: slots.sort((a, b) => a.d - b.d || a.start.localeCompare(b.start)) };
}

export function subjectForm(s) {
  const edit = !!s;
  s = s || { code: '', name: '', instructor: teacher || '', room: '', slots: [{ d: 1, start: '08:00', end: '10:00' }] };
  const rows = slotsOf(s).slice().sort((a, b) => a.d - b.d || a.start.localeCompare(b.start)).map(slotRow).join('');
  openModal(`${modalHead(edit ? 'Edit subject' : 'Add subject')}
      <form data-form="subject" class="stack"><input type="hidden" name="orig" value="${esc(edit ? s.code : '')}">
        <label class="field"><span class="lbl">Course code</span><input type="text" name="code" required value="${esc(s.code)}" ${edit ? 'readonly' : ''}></label>
        <label class="field"><span class="lbl">Subject name</span><input type="text" name="name" required value="${esc(s.name)}"></label>
        <div class="grid cols-2"><label class="field"><span class="lbl">Instructor</span><input type="text" name="instructor" value="${esc(s.instructor)}"></label>
        <label class="field"><span class="lbl">Room</span><input type="text" name="room" value="${esc(s.room)}"></label></div>
        <div class="field"><span class="lbl">Schedule</span><div class="slots" id="slots">${rows}</div>
        <button type="button" class="btn small slot-add" data-act="addSlot">+ Add another time</button></div>
        <div class="actions"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save</button></div>
      </form>`);
}
