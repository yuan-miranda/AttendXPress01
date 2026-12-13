/* Shared UI plumbing: toasts, the modal, confirm dialogs and dismissible notices. */
import { $, esc, ymd } from './utils.js';
import { ic } from './icons.js';

/* ---- toasts ---- */
export function toast(msg, type) {
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  const tx = document.createElement('span'); tx.textContent = msg; el.appendChild(tx);
  const x = document.createElement('button'); x.type = 'button'; x.className = 'x-btn'; x.setAttribute('aria-label', 'Dismiss'); x.innerHTML = ic('x');
  x.addEventListener('click', () => el.remove()); el.appendChild(x);
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

/* ---- modal ---- */
let modalCleanup = null;   // e.g. stops the camera when the scan modal closes
export function onModalClose(fn) { modalCleanup = fn; }

export const modalOpen = () => !$('#modal').hidden;

export function openModal(html) {
  if (modalCleanup) { modalCleanup(); modalCleanup = null; }
  $('#modalBox').innerHTML = html;
  $('#modal').hidden = false;
  const f = $('#modalBox').querySelector('input:not([type=hidden]),select,textarea');
  if (f && window.matchMedia('(min-width: 640px)').matches) f.focus();   // no auto-focus on phones (keyboard pop-up)
}

export function closeModal() {
  if (modalCleanup) { modalCleanup(); modalCleanup = null; }
  $('#modal').hidden = true; $('#modalBox').innerHTML = '';
}

export const modalHead = title => `<h2><span>${title}</span><button class="icon-btn" data-act="closeModal" aria-label="Close">${ic('x')}</button></h2>`;

export function confirmModal(msg, yesLabel, onYes, danger) {
  openModal(`${modalHead('Please confirm')}<p>${msg}</p>
      <div class="actions"><button class="btn" data-act="closeModal">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" id="confirmYes">${esc(yesLabel)}</button></div>`);
  $('#confirmYes').addEventListener('click', () => { closeModal(); onYes(); });
}

/* ---- notices get an X; dismissed ones stay hidden for the rest of the day ---- */
const DISMISSED_KEY = 'attendxpress.dismissed';
const dismissed = (() => {
  const day = ymd(new Date()); let items = [];
  try { const o = JSON.parse(localStorage.getItem(DISMISSED_KEY) || '{}'); if (o.day === day) items = o.items || []; } catch { /* ignore */ }
  const set = new Set(items);
  set.persist = () => { try { localStorage.setItem(DISMISSED_KEY, JSON.stringify({ day, items: Array.from(set) })); } catch { /* ignore */ } };
  return set;
})();

export function addNoticeClose() {
  document.querySelectorAll('.notice:not([data-x])').forEach(n => {
    const k = n.textContent.trim();
    if (dismissed.has(k)) { n.remove(); return; }
    n.dataset.x = '1'; n.classList.add('has-x');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'x-btn'; b.setAttribute('aria-label', 'Dismiss'); b.innerHTML = ic('x');
    b.addEventListener('click', () => { dismissed.add(k); dismissed.persist(); n.remove(); });
    n.appendChild(b);
  });
}
