/* App-wide actions: navigation, role switch, sidebar, settings, view mode, picking a student. */
import { $, lsSet } from '../utils.js';
import { S, ui, setRole, setMe, setState, save, takePendingCode } from '../state.js';
import { seed } from '../seed.js';
import { toast, closeModal, confirmModal, modalOpen } from '../ui.js';
import { render } from '../render.js';
import { openSettings } from '../modals/settings.js';
import { setFont } from '../font.js';
import { openCheckin } from '../modals/checkin.js';

const go = () => { render(); window.scrollTo(0, 0); };

export const actions = {
  closeModal,
  nav: el => { ui.view = el.dataset.view; go(); },
  role: el => {
    if (modalOpen()) closeModal();
    const r = el.dataset.role;
    setRole(r); lsSet('sessionStorage', 'axp.role', r); lsSet('localStorage', 'attendxpress.role', r);
    ui.view = null; go();
  },
  toggleSide: () => {
    const a = $('#app'); a.classList.toggle('collapsed');
    lsSet('localStorage', 'attendxpress.collapsed', a.classList.contains('collapsed') ? '1' : '');
  },
  settings: openSettings,
  simpleView: () => { lsSet('localStorage', 'attendxpress.simple', '1'); go(); },
  fullView: () => { lsSet('localStorage', 'attendxpress.simple', '0'); go(); toast('Full view on. Tap Simplified to go back.'); },
  switchStudent: () => { setMe(null); closeModal(); ui.view = null; render(); },
  resetData: () => confirmModal('Reset everything back to the sample data? Your changes will be lost.', 'Reset', () => {
    setState(seed()); save(); ui.subj = null; ui.view = null; closeModal(); render(); toast('Sample data restored.', 'ok');
  }, true)
};

export const forms = {
  pick: f => {
    setMe(f.sid.value); ui.view = null; render();
    const c = takePendingCode(); if (c) openCheckin(c);
  },
  settings: f => {
    S.settings.dark = f.dark.checked;
    setFont(f.font.value);
    save(); closeModal(); render();
  }
};
