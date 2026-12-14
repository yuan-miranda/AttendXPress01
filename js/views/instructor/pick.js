/* First visit as an instructor on a device: each teacher picks their own name once and sees only their subjects. */
import { esc } from '../../utils.js';
import { S } from '../../state.js';
import { teachers } from '../../attendance.js';

export function viewPickTeacher() {
  const options = teachers().map(name => {
    const codes = S.subjects.filter(s => s.instructor === name).map(s => s.code).join(', ');
    return `<option value="${esc(name)}">${esc(name)} (${esc(codes)})</option>`;
  }).join('');
  return `<section class="page"><div class="card stack">
      <h1>Welcome! Who are you?</h1>
      <p class="muted">Pick your name once. This device will remember it, and you will only see your own subjects. Not on the list? Add yourself as the instructor of a subject first.</p>
      <form data-form="pickTeacher" class="stack">
        <label class="field"><span class="lbl">Your name</span>
          <select name="teacher" required><option value="">Choose your name...</option>
          ${options}</select></label>
        <button class="btn primary big" type="submit">Continue</button>
      </form></div></section>`;
}
