/* Small helpers: DOM lookups, escaping, dates and times, storage. */
import { nowDate } from './time.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);

export const pad = n => String(n).padStart(2, '0');
export const uid = () => Math.random().toString(36).slice(2, 9);
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ---- dates (local time, 'YYYY-MM-DD' strings) ---- */
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const todayStr = () => ymd(nowDate());
export const fmtDate = (s, withYear) => parse(s).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: withYear ? 'numeric' : undefined });

/* ---- times ('HH:MM' strings and minutes since midnight) ---- */
export const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const minToTime = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const nowMinutes = (d = nowDate()) => d.getHours() * 60 + d.getMinutes();
export const fmtTime = t => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`; };
export const mmss = ms => { const s = Math.ceil(ms / 1000); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
export const daysLabel = days => days.slice().sort().map(d => DOW[d]).join(' / ');

/* ---- names ('Last, First M.') ---- */
export function givenName(name) {
  const g = (name.split(',')[1] || name).trim().split(' ');
  if (g.length > 1 && /^[A-Z]\.?$/.test(g[g.length - 1])) g.pop();
  return g.join(' ');
}

/* ---- storage that never throws (private mode, blocked cookies) ---- */
export function lsGet(store, k) { try { return window[store].getItem(k); } catch { return null; } }
export function lsSet(store, k, v) { try { window[store].setItem(k, v); } catch { /* ignore */ } }
