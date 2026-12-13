/* First visit on a device: the student picks their name once. */
import { esc } from '../../utils.js';
import { S } from '../../state.js';

export function viewPick() {
  const options = S.students.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  return `<section class="page"><div class="card stack">
      <h1>Welcome! Who are you?</h1>
      <p class="muted">Pick your name once. This device will remember it. Not on the list? Ask your instructor to add you in the Class tab.</p>
      <form data-form="pick" class="stack">
        <label class="field"><span class="lbl">Your name</span>
          <select name="sid" required><option value="">Choose your name...</option>
          ${options}</select></label>
        <button class="btn primary big" type="submit">Continue</button>
      </form></div></section>`;
}
