/* App state.
   S    - the shared class data (students, subjects, records, sessions, excuses, settings); saved to
          localStorage and, when served by server.py, synced live to every device.
   me   - the student using this device (remembered per device).
   role - 'student' or 'instructor' view (per tab, falls back to the last one used).
   ui   - view state that is never saved (current tab, filters, sheet date, ...).
   Other modules read these as live bindings and change them only through the setters below. */
import { todayStr, lsGet, lsSet } from './utils.js';
import { seed } from './seed.js';
import { toast } from './ui.js';
import { syncPush } from './sync.js';
import { clearStatsCache } from './attendance.js';

export const KEY = 'attendxpress.v1';

export let S = null;
export let me = lsGet('localStorage', 'attendxpress.me');
export let role = lsGet('sessionStorage', 'axp.role') || lsGet('localStorage', 'attendxpress.role') || 'student';
export let account = lsGet('localStorage', 'attendxpress.account');   // email of whoever is signed in on this device
export let teacher = lsGet('localStorage', 'attendxpress.teacher');   // the instructor using this device (each teacher keeps their own subjects)
export let pendingCode = null;   // 4-digit code from a scanned QR link, used once a student is picked

export const ui = {
  view: null, subj: null, date: todayStr(), q: '', sort: 'name', rf: 'all', openSubj: null,
  histSubj: 'all', histMonth: todayStr().slice(0, 7),
  repSubj: 'all', repType: 'term', repDate: todayStr(), repSortK: null, repSortDir: 1, repSem: '1st'
};

/** Re-points the date filters at "today" (after the app clock was changed). */
export function resetUiDates() { ui.date = ui.repDate = todayStr(); ui.histMonth = todayStr().slice(0, 7); }

export function setState(next) { S = next; clearStatsCache(); }
export function setRole(r) { role = r; }
export function setAccount(email) { account = email; lsSet('localStorage', 'attendxpress.account', email || ''); }
export function setTeacher(name) { teacher = name; lsSet('localStorage', 'attendxpress.teacher', name || ''); }
export function setMe(id) { me = id; lsSet('localStorage', 'attendxpress.me', id || ''); }
export function setPendingCode(c) { pendingCode = c; }
export function takePendingCode() { const c = pendingCode; pendingCode = null; return c; }

/* Students on phones get the simplified screen unless they chose "Full view". */
export const phoneQuery = window.matchMedia ? window.matchMedia('(max-width: 559px)') : { matches: false };
export const isSimple = () => role === 'student' && !!me && phoneQuery.matches && lsGet('localStorage', 'attendxpress.simple') !== '0';

/* ---- load / save ---- */
export function initState() { S = load(); }

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      // IT2503 marks the very first demo data set, which is replaced by the seed
      if (d && d.v === 1 && d.students && d.subjects && d.records && !d.subjects.some(s => s.code === 'IT2503')) {
        d.sessions = d.sessions || [];
        d.excuses = d.excuses || [];
        if (migrate(d)) storeLocal(d);
        return d;
      }
    }
  } catch { /* fall through to seed */ }
  const d = seed();
  d.sched = 3; d.roster = 3;
  try { const old = JSON.parse(localStorage.getItem(KEY) || '{}'); if (old.settings && old.settings.dark) d.settings.dark = true; } catch { /* ignore */ }
  storeLocal(d);
  return d;
}

export function storeLocal(d = S) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* ignore */ }
}

let saveWarned = false;
export function save() {
  clearStatsCache();
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { if (!saveWarned) { saveWarned = true; toast('Could not save. Your browser may be blocking storage.', 'err'); } }
  syncPush();
}

/* ---- one-time data migrations (flags live in the data so every device runs them once) ---- */
const SCHED_FIX = {
  RIZAL: [{ d: 1, start: '12:30', end: '14:30' }, { d: 2, start: '11:00', end: '12:00' }],
  OS: [{ d: 1, start: '14:30', end: '16:30' }, { d: 2, start: '08:00', end: '11:00' }],
  RPH: [{ d: 1, start: '16:30', end: '18:00' }, { d: 4, start: '08:00', end: '09:30' }],
  OOP: [{ d: 2, start: '13:00', end: '15:00' }, { d: 2, start: '15:00', end: '18:00' }],
  HCI: [{ d: 4, start: '10:00', end: '12:00' }, { d: 5, start: '10:00', end: '12:00' }, { d: 5, start: '13:00', end: '14:00' }],
  DSA: [{ d: 4, start: '13:00', end: '15:00' }, { d: 5, start: '14:00', end: '17:00' }],
  PATHFIT3: [{ d: 4, start: '15:00', end: '17:00' }],
  COMM: [{ d: 5, start: '07:00', end: '10:00' }]
};

/** Applies pending migrations to d in place. Returns true if anything changed. */
export function migrate(d) {
  if (!d) return false;
  let changed = false;
  if (d.sched !== 3) {   // v3: real OneSTI schedule (multi-slot)
    (d.subjects || []).forEach(s => {
      const f = SCHED_FIX[s.code];
      if (f) { s.slots = f.map(x => Object.assign({}, x)); delete s.days; delete s.start; delete s.end; }
    });
    d.sched = 3; changed = true;
  }
  if (d.roster !== 3) {  // roster cut to the first three students
    const keep = new Set((d.students || []).slice(0, 3).map(x => x.id));
    d.students = (d.students || []).filter(x => keep.has(x.id));
    Object.keys(d.records || {}).forEach(k => { Object.keys(d.records[k]).forEach(id => { if (!keep.has(id)) delete d.records[k][id]; }); });
    d.excuses = (d.excuses || []).filter(x => keep.has(x.sid));
    d.roster = 3; changed = true;
  }
  return changed;
}
