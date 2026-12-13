/* Stacked subject cards in the simple view. One card per subject; the top card starts on the
   class happening now. Swipe or tap the sides to flip, tap the current class to check in.
   Auto-advances every 30 s unless the student touched it recently. */
import { $, $$ } from './utils.js';
import { S } from './state.js';
import { openCheckin } from './modals/checkin.js';

const PAUSE_MS = 30000;
// x px, y px, rotate deg, scale for: top card, 2nd, 3rd, and the last card peeking from behind
const POSE = [[0, 0, 0, 1], [-12, 5, -7, .97], [12, 3, 6, .94], [-5, 8, -11, .91]];

let idx = 0, pausedUntil = 0, seeded = false, busy = false;

/** Called on every render of the simple view; only the first call picks the starting card. */
export function seedDeck(currentIdx) { if (!seeded) { seeded = true; idx = currentIdx; } }

export function deckLayout() {
  const cards = $$('#deck .deck-card'), n = cards.length; if (!n) return;
  cards.forEach((c, i) => {
    const k = (i - idx + n) % n, last = n > 3 && k === n - 1;
    const p = POSE[last ? 3 : Math.min(k, 2)], visible = k <= 2 || last;
    c.style.setProperty('--x', p[0] + 'px'); c.style.setProperty('--y', p[1] + 'px'); c.style.setProperty('--r', p[2] + 'deg'); c.style.setProperty('--s', p[3]);
    c.style.zIndex = last ? 1 : 20 - k;
    c.classList.toggle('far', !visible); c.classList.toggle('top', k === 0); c.classList.toggle('next', k === 1); c.classList.remove('out');
  });
}

const pause = () => { pausedUntil = Date.now() + PAUSE_MS; };

function next() {
  const n = S.subjects.length; if (!n || busy) return;
  const top = $('#deck .deck-card.top'); pause();
  if (!top || n < 2) { idx = (idx + 1) % n; deckLayout(); return; }
  busy = true; top.classList.add('out'); top.style.zIndex = 40;   // fly the top card out, then restack
  setTimeout(() => { idx = (idx + 1) % n; deckLayout(); setTimeout(() => { busy = false; }, 500); }, 340);
}

function prev() {
  const n = S.subjects.length; if (!n || busy) return;
  idx = (idx - 1 + n) % n; pause(); deckLayout();
}

/** Back to the current subject (reset button). */
export function deckReset() {
  const d = $('#deck'); if (!d) return;
  idx = +d.dataset.cur || 0; pause(); deckLayout();
}

export function initDeck() {
  setInterval(() => {
    if (!$('#deck') || Date.now() < pausedUntil || document.hidden) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    next();
  }, PAUSE_MS);

  let startX = null, swiped = false;
  document.addEventListener('pointerdown', e => {
    startX = e.target.closest && e.target.closest('#deck') && !e.target.closest('.deck-reset') ? e.clientX : null;
  });
  document.addEventListener('pointerup', e => {
    if (startX === null) return;
    const dx = e.clientX - startX; startX = null;
    if (Math.abs(dx) > 28) { swiped = true; if (dx < 0) next(); else prev(); }
  });
  document.addEventListener('click', e => {
    const d = e.target.closest && e.target.closest('#deck'); if (!d || e.target.closest('.deck-reset')) return;
    if (swiped) { swiped = false; return; }   // the click that ends a swipe
    const top = $('#deck .deck-card.top'), btn = $('.checkin');
    if (top && top.contains(e.target) && top.classList.contains('current') && btn && !btn.disabled) { pause(); openCheckin(); }
    else next();
  });
}
