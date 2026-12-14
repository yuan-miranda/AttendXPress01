/* Settings modal: font, dark mode, test clock, log out, demo reset. Class settings live in config.json. */
import { S, account } from '../state.js';
import { acct } from '../accounts.js';
import { nowDate, getTimeOffset } from '../time.js';
import { ymd, pad, esc } from '../utils.js';
import { openModal, modalHead } from '../ui.js';
import { FONTS, getFont } from '../font.js';

export function openSettings() {
  const isAdmin = !!acct && acct.role === 'admin';   // the test clock changes the time for everyone, so only the admin gets it
  const t = nowDate(), clock = `${ymd(t)}T${pad(t.getHours())}:${pad(t.getMinutes())}`;
  openModal(`${modalHead('Settings')}
      <form data-form="settings" class="stack">
        <p class="muted logged-in">Logged in as <strong>${esc(account || '')}</strong></p>
        <label class="field"><span class="lbl">Font</span><select name="font">${FONTS.map(([v, n]) => `<option value="${v}"${v === getFont() ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="row-flex"><input type="checkbox" name="dark" ${S.settings.dark ? 'checked' : ''}> <span>Dark mode</span></label>
        ${isAdmin ? `<label class="field"><span class="lbl">Pretend it is (testing)</span><input type="datetime-local" name="mockTime" value="${clock}"></label>
        ${getTimeOffset() ? '<button type="button" class="btn small" data-act="realTime">Use the real time</button>' : ''}` : ''}
        ${acct && acct.role === 'admin' ? '<div class="row-flex"><button type="button" class="btn small danger" data-act="resetData">Reset demo data</button></div>' : ''}
        <div class="actions"><button type="button" class="btn" data-act="logout">Log out</button><button class="btn primary" type="submit">Save</button></div>
      </form>`);
}
