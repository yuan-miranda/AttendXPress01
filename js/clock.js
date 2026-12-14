/* Header clock and QR session countdowns, updated every second. */
import { $, $$, mmss } from './utils.js';
import { toast, modalOpen } from './ui.js';
import { render } from './render.js';
import { autoMark } from './auto.js';
import { nowDate, nowMs, getTimeOffset } from './time.js';

/** Updates the clock and countdowns. Returns true if a countdown has run out. */
export function tickClock() {
  const n = nowDate();
  $('#clockTime').textContent = n.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  $('#clockDate').textContent = n.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) + (getTimeOffset() ? ' (test time)' : '');
  let expired = false;
  $$('[data-expires]').forEach(el => {
    const left = +el.dataset.expires - nowMs();
    if (left <= 0) expired = true; else el.textContent = mmss(left);
  });
  return expired;
}

export function startClock() {
  let redraw = false, closed = false;
  setInterval(() => {
    if (autoMark()) redraw = true;
    if (tickClock()) { redraw = true; closed = true; }
    if (redraw && !modalOpen()) { render(); if (closed) toast('Check-in closed.'); redraw = closed = false; }
  }, 1000);
}
