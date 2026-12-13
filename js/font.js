/* Font choice (per device, saved in localStorage). The fonts themselves are declared in css/fonts.css. */
import { lsGet, lsSet } from './utils.js';

export const FONTS = [
  ['system', 'System'], ['atkinson', 'Atkinson Hyperlegible'], ['atkinson-next', 'Atkinson Hyperlegible Next'],
  ['lexend', 'Lexend'], ['figtree', 'Figtree'], ['jakarta', 'Plus Jakarta Sans'], ['public', 'Public Sans']
];
const KEY = 'attendxpress.font';

export const getFont = () => { const f = lsGet('localStorage', KEY); return FONTS.some(x => x[0] === f) ? f : 'lexend'; };
export function setFont(f) { lsSet('localStorage', KEY, f); applyFont(); }
export function applyFont() {
  const f = getFont();
  if (f === 'system') delete document.documentElement.dataset.font; else document.documentElement.dataset.font = f;
}
