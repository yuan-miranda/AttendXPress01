/* Student actions: mark attendance, requests, excuses, subject cards, history month and filter. */
import { $, pad, uid, todayStr } from '../utils.js';
import { ic } from '../icons.js';
import { S, me, ui, save } from '../state.js';
import { nowMs } from '../time.js';
import { markOf } from '../attendance.js';
import { doCheckIn } from '../checkin.js';
import { toast, closeModal } from '../ui.js';
import { render } from '../render.js';
import { deckReset } from '../deck.js';
import { openCheckin, openExcuse, openScan, showCheckInResult } from '../modals/checkin.js';

function shiftMonth(delta) {
  const [y, m] = ui.histMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  ui.histMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  render();
}

export const actions = {
  openCheckin: () => openCheckin(),
  scan: openScan,
  openExcuse: el => openExcuse(el.dataset.code, el.dataset.date),
  deckReset,
  deckEye: el => {   // hide or show the cards (the layout stays), remembered on this device
    const d = $('#deck'); if (!d) return;
    const off = d.classList.toggle('cards-off');
    try { localStorage.setItem('attendxpress.hideCards', off ? '1' : '0'); } catch { /* ignore */ }
    el.innerHTML = ic(off ? 'eyeoff' : 'eye');
    el.title = el.ariaLabel = off ? 'Show cards' : 'Hide cards';
  },
  subjOpen: el => { ui.openSubj = ui.openSubj === el.dataset.code ? null : el.dataset.code; render(); window.scrollTo(0, 0); },
  histSubj: el => { ui.histSubj = el.dataset.code; render(); },
  histPrev: () => shiftMonth(-1),
  histNext: () => shiftMonth(1)
};

export const forms = {
  checkin: async f => { const code = f.code.value; showCheckInResult(await doCheckIn(code), code); },
  checkinReq: f => {
    const code = f.subject.value, date = todayStr();
    const cur = markOf(code, date, me);
    if (cur && (cur.s === 'P' || cur.s === 'L')) { closeModal(); toast('You are already marked for that class.'); return; }
    if (S.excuses.some(x => x.kind === 'checkin' && x.sid === me && x.subject === code && x.date === date && x.status === 'pending')) {
      closeModal(); toast('You already sent a request for that class.'); return;
    }
    S.excuses.push({ id: uid(), kind: 'checkin', sid: me, subject: code, date, reason: f.note.value.trim() || 'Asking to be marked.', hasDoc: false, status: 'pending', createdAt: nowMs() });
    save(); closeModal(); render(); toast('Request sent to your instructor.', 'ok');
  },
  excuse: f => {
    const [code, date] = f.ab.value.split('|');
    S.excuses.push({ id: uid(), sid: me, subject: code, date, reason: f.reason.value.trim(), hasDoc: f.doc.checked, status: 'pending', createdAt: nowMs() });
    save(); closeModal(); render(); toast('Request sent to your instructor.', 'ok');
  }
};
