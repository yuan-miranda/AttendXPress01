/* App-wide actions: navigation, role switch, sidebar, settings, view mode, picking a student. */
import { $, lsSet } from '../utils.js';
import { findAccount } from '../accounts.js';
import { S, ui, setAccount, setMe, setTeacher, setState, save, takePendingCode } from '../state.js';
import { seed } from '../seed.js';
import { toast, closeModal, confirmModal } from '../ui.js';
import { render } from '../render.js';
import { openSettings } from '../modals/settings.js';
import { setFont } from '../font.js';
import { openCheckin } from '../modals/checkin.js';

const go = () => { render(); window.scrollTo(0, 0); };

export const actions = {
  closeModal,
  nav: el => { ui.view = el.dataset.view; go(); },
  toggleSide: () => {
    const a = $('#app'); a.classList.toggle('collapsed');
    lsSet('localStorage', 'attendxpress.collapsed', a.classList.contains('collapsed') ? '1' : '');
  },
  settings: openSettings,
  realTime: () => { S.settings.timeOffset = 0; save(); closeModal(); render(); toast('Using the real time again.', 'ok'); },
  simpleView: () => { lsSet('localStorage', 'attendxpress.simple', '1'); go(); },
  fullView: () => { lsSet('localStorage', 'attendxpress.simple', '0'); go(); toast('Full view on. Tap Simplified to go back.'); },
  logout: () => { setAccount(null); setMe(null); setTeacher(null); closeModal(); ui.view = null; ui.subj = null; render(); },
  resetData: () => confirmModal('Reset everything back to the sample data? Your changes will be lost.', 'Reset', () => {
    setState(seed()); save(); ui.subj = null; ui.view = null; closeModal(); render(); toast('Sample data restored.', 'ok');
  }, true)
};

export const forms = {
  login: f => {
    const acc = findAccount(f.email.value), msg = $('#loginMsg');
    if (!acc) { if (msg) msg.textContent = 'No account with that email. Check your last name and the last 6 digits of your ID.'; return; }
    setAccount(acc.email); ui.view = null; ui.subj = null; render();
    const c = acc.role === 'student' ? takePendingCode() : null; if (c) openCheckin(c);
  },
  settings: f => {
    S.settings.dark = f.dark.checked;
    setFont(f.font.value);
    if (f.mockTime.value !== f.mockTime.defaultValue) {   // the test clock was edited
      const t = new Date(f.mockTime.value).getTime();
      S.settings.timeOffset = isNaN(t) ? 0 : t - Date.now();
    }
    save(); closeModal(); render();
  }
};
