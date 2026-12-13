/* Settings modal: font, dark mode, view switch, student switch, demo reset. Class settings live in config.json. */
import { S, me, role, isSimple } from '../state.js';
import { openModal, modalHead } from '../ui.js';
import { FONTS, getFont } from '../font.js';

export function openSettings() {
  openModal(`${modalHead('Settings')}
      <form data-form="settings" class="stack">
        <label class="field"><span class="lbl">Font</span><select name="font">${FONTS.map(([v, n]) => `<option value="${v}"${v === getFont() ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="row-flex"><input type="checkbox" name="dark" ${S.settings.dark ? 'checked' : ''}> <span>Dark mode</span></label>
        ${isSimple() ? '<button type="button" class="btn small" data-act="role" data-role="instructor" data-simple-off="1">Switch to instructor view</button>' : ''}
        <div class="row-flex">${role === 'student' && me ? '<button type="button" class="btn small" data-act="switchStudent">Not you? Switch student</button>' : ''}<button type="button" class="btn small danger" data-act="resetData">Reset demo data</button></div>
        <div class="actions"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save</button></div>
      </form>`);
}
