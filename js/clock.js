/* Header clock and QR session countdowns, updated every second. */
import { $, $$, mmss } from './utils.js';
import { toast, modalOpen } from './ui.js';
import { render } from './render.js';

/** Updates the clock and countdowns. Returns true if a countdown has run out. */
export function tickClock() {
  const n = new Date();
  $('#clockTime').textContent = n.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  $('#clockDate').textContent = n.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  let expired = false;
  $$('[data-expires]').forEach(el => {
    const left = +el.dataset.expires - Date.now();
    if (left <= 0) expired = true; else el.textContent = mmss(left);
  });
  return expired;
}

export function startClock() {
  setInterval(() => {
    if (tickClock() && !modalOpen()) { render(); toast('Check-in closed.'); }
  }, 1000);
}
