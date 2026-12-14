/* App state.
   S    - the shared class data (students, subjects, records, sessions, excuses, settings). It lives on the server
          and arrives over the websocket after login; the browser keeps no copy of it.
   me   - the student using this device (remembered per device).
   role - 'student' or 'instructor' view (per tab, falls back to the last one used).
   ui   - view state that is never saved (current tab, filters, sheet date, ...).
   Other modules read these as live bindings and change them only through the setters below. */
import { todayStr, lsGet, lsSet } from './utils.js';
import { syncPush } from './sync.js';
import { clearStatsCache } from './attendance.js';
import { getToken } from './accounts.js';

const OLD_KEY = 'attendxpress.v1';   // the old local copy of the data; removed on start

export let S = null;
export let me = lsGet('localStorage', 'attendxpress.me');
export let role = lsGet('sessionStorage', 'axp.role') || lsGet('localStorage', 'attendxpress.role') || 'student';
export let account = null;   // email of whoever is logged in on this device (from the server)
export let booting = !!getToken();   // a login token is saved: wait for the server to say who it is
export let synced = false;   // the class data has arrived from the server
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
export function setAccount(email) { account = email; }
export function setBooting(v) { booting = v; }
export function setSynced(v) { synced = v; }
export function setTeacher(name) { teacher = name; lsSet('localStorage', 'attendxpress.teacher', name || ''); }
export function setMe(id) { me = id; lsSet('localStorage', 'attendxpress.me', id || ''); }
export function setPendingCode(c) { pendingCode = c; }
export function takePendingCode() { const c = pendingCode; pendingCode = null; return c; }

/* Students on phones get the simplified screen unless they chose "Full view". */
export const phoneQuery = window.matchMedia ? window.matchMedia('(max-width: 559px)') : { matches: false };
export const isSimple = () => role === 'student' && !!me && phoneQuery.matches && lsGet('localStorage', 'attendxpress.simple') !== '0';

/* ---- start / save ---- */
export function emptyState() {
  return { v: 1, settings: { dark: lsGet('localStorage', 'attendxpress.dark') === '1' }, students: [], subjects: [], records: {}, sessions: [], excuses: [], sched: 3, roster: 3 };
}

export function initState() {
  try { localStorage.removeItem(OLD_KEY); } catch { /* ignore */ }
  S = emptyState();
}

/** Sends this device's changes to the server (dark mode stays on this device). */
export function save() {
  clearStatsCache();
  lsSet('localStorage', 'attendxpress.dark', S.settings.dark ? '1' : '');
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
