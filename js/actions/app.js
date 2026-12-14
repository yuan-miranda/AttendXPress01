/* App-wide actions: navigation, role switch, sidebar, settings, view mode, picking a student. */
import { $, lsSet } from '../utils.js';
import { ic } from '../icons.js';
import { acct, setAcct, setToken, apiLogin, apiPassword, apiLogout } from '../accounts.js';
import { S, ui, setAccount, setMe, setTeacher, setState, emptyState, save } from '../state.js';
import { connect, disconnect } from '../sync.js';
import { seed } from '../seed.js';
import { toast, closeModal, confirmModal } from '../ui.js';
import { render } from '../render.js';
import { openSettings } from '../modals/settings.js';
import { setFont } from '../font.js';

const go = () => { render(); window.scrollTo(0, 0); };

export const actions = {
  closeModal,
  nav: el => { ui.view = el.dataset.view; go(); },
  togglePw: el => {   // show or hide the typed password
    const i = el.parentNode.querySelector('input'), show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    el.innerHTML = ic(show ? 'eyeoff' : 'eye');
    el.title = el.ariaLabel = show ? 'Hide password' : 'Show password';
  },
  toggleSide: () => {
    const a = $('#app'); a.classList.toggle('collapsed');
    lsSet('localStorage', 'attendxpress.collapsed', a.classList.contains('collapsed') ? '1' : '');
  },
  settings: openSettings,
  realTime: () => { S.settings.timeOffset = 0; save(); closeModal(); render(); toast('Using the real time again.', 'ok'); },
  simpleView: () => { lsSet('localStorage', 'attendxpress.simple', '1'); go(); },
  fullView: () => { lsSet('localStorage', 'attendxpress.simple', '0'); go(); toast('Full view on. Tap Simplified to go back.'); },
  logout: async () => {
    closeModal();
    await apiLogout();   // the server forgets this login
    setToken(''); setAcct(null); setAccount(null); setMe(null); setTeacher(null);
    disconnect(); setState(emptyState());   // nothing of the class data stays in this browser
    ui.view = null; ui.subj = null; render();
  },
  resetData: () => confirmModal('Reset everything back to the sample data? Your changes will be lost.', 'Reset', () => {
    setState(seed()); save(); ui.subj = null; ui.view = null; closeModal(); render(); toast('Sample data restored.', 'ok');
  }, true)
};

export const forms = {
  newPassword: async f => {
    const msg = $('#loginMsg'), a = f.pw1.value, b = f.pw2.value;
    const bad = !acct ? 'Please log in again.' : a.length < 6 ? 'Use at least 6 characters.' : a !== b ? 'The two passwords do not match.' : '';
    if (bad) { if (msg) msg.textContent = bad; return; }
    const r = await apiPassword(a);
    if (!r.ok) { const m = $('#loginMsg'); if (m) m.textContent = r.error || 'Could not save the password.'; return; }
    setAcct(Object.assign({}, acct, { mustChange: false }));
    connect(); render(); toast('Password saved.', 'ok');
  },
  login: async f => {
    const btn = f.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
    const r = await apiLogin(f.email.value, f.password.value);
    if (btn) btn.disabled = false;
    if (!r.ok || !r.token) { const m = $('#loginMsg'); if (m) m.textContent = r.error || 'Wrong email or password.'; return; }
    setToken(r.token); setAcct(r.account); setAccount(r.account.email);
    ui.view = null; ui.subj = null;
    if (!r.account.mustChange) connect();
    render();
  },
  settings: f => {
    S.settings.dark = f.dark.checked;
    setFont(f.font.value);
    if (f.mockTime && f.mockTime.value !== f.mockTime.defaultValue) {   // the test clock was edited
      const t = new Date(f.mockTime.value).getTime();
      S.settings.timeOffset = isNaN(t) ? 0 : t - Date.now();
    }
    save(); closeModal(); render();
  }
};
