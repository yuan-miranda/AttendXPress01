/* AttendXPress - attendance app for BSIT 2B, STI College Baliuag
   Plain JavaScript. All data is kept in localStorage (key: attendxpress.v1). */
(function () {
  'use strict';

  /* =====================================================================
     Small helpers
     ===================================================================== */
  const KEY = 'attendxpress.v1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const todayStr = () => ymd(new Date());
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const fmtDate = (s, withYear) => parse(s).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: withYear ? 'numeric' : undefined });
  const fmtTime = t => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`; };
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const mmss = ms => { const s = Math.ceil(ms / 1000); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
  const uid = () => Math.random().toString(36).slice(2, 9);
  const daysLabel = days => days.slice().sort().map(d => DOW[d]).join(' / ');
  const givenName = n => { const g = (n.split(',')[1] || n).trim().split(' '); if (g.length > 1 && /^[A-Z]\.?$/.test(g[g.length - 1])) g.pop(); return g.join(' '); };
  const initials = n => { const [l, g] = n.split(','); return ((g || '').trim()[0] || '') + ((l || '').trim()[0] || ''); };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  function lsGet(store, k) { try { return window[store].getItem(k); } catch (e) { return null; } }
  function lsSet(store, k, v) { try { window[store].setItem(k, v); } catch (e) { /* ignore */ } }

  const ICONS = {
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/>',
    scanqr: '<path d="M17 12v4a1 1 0 0 1-1 1h-4"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M17 8V7"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M7 17h.01"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><rect x="7" y="7" width="5" height="5" rx="1"/>',
    rotatecw: '<path d="M12 5H6a2 2 0 0 0-2 2v3"/><path d="m9 8 3-3-3-3"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>',
    check: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    chart: '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    note: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    print: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    left: '<polyline points="15 18 9 12 15 6"/>',
    right: '<polyline points="9 18 15 12 9 6"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>',
    alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    party: '<path d="M5 21l4-12 8 8z"/><path d="M14 4v2M19 9h2M17 5l1-1M20 13l1 1"/>'
  };
  const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  const STATUS = {
    P: { label: 'Present', short: 'P', cls: 'p' },
    L: { label: 'Late', short: 'L', cls: 'l' },
    A: { label: 'Absent', short: 'A', cls: 'a' },
    E: { label: 'Excused', short: 'E', cls: 'e' }
  };
  const sBadge = s => s && STATUS[s] ? `<span class="badge ${STATUS[s].cls}">${STATUS[s].label}</span>` : '<span class="badge none">Not marked</span>';

  /* =====================================================================
     Sample data (seed)
     ===================================================================== */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const SEED_STUDENTS = [
    'Aquino, Mark Joseph B.', 'Bautista, Angelica M.', 'Castillo, John Paul R.', 'Dela Cruz, Maria Cristina S.',
    'Domingo, Kenneth L.', 'Enriquez, Jasmine P.', 'Fernandez, Carlo Miguel D.', 'Galang, Trisha Anne C.',
    'Garcia, Jerome V.', 'Hernandez, Bea Nicole T.', 'Ignacio, Ramon Luis F.', 'Jimenez, Clarissa O.',
    'Lacson, Justin Paul E.', 'Layug, Kristine Joy A.', 'Magat, Rafael N.', 'Manalo, Sophia Isabelle G.',
    'Mendoza, Christian James H.', 'Natividad, Alyssa Mae U.', 'Ocampo, Paulo Gabriel I.', 'Pangilinan, Hazel Ann J.',
    'Quizon, Dennis K.', 'Ramos, Patricia Louise W.', 'Salvador, Neil Angelo Y.', 'Santos, Ma. Theresa Q.',
    'Soriano, Vince Adrian Z.', 'Tolentino, Rhea Camille L.', 'Valdez, Joshua Emmanuel R.', 'Villanueva, Erika Joy S.',
    'Yap, Gabriel Anthony M.', 'Zamora, Lance Daniel P.'
  ];

  const SEED_SUBJECTS = [
    { code: 'RIZAL', name: 'Life and Works of Rizal', instructor: 'Lovely Princess Tangcangco', room: 'TBA', slots: [{ d: 1, start: '12:30', end: '14:30' }, { d: 2, start: '11:00', end: '12:00' }] },
    { code: 'OS', name: 'Platform Technology (Operating Systems)', instructor: 'Kar-El Paulino', room: 'TBA', slots: [{ d: 1, start: '14:30', end: '16:30' }, { d: 2, start: '08:00', end: '11:00' }] },
    { code: 'RPH', name: 'Readings in Philippine History', instructor: 'Ivonie Joice Toribio', room: 'TBA', slots: [{ d: 1, start: '16:30', end: '18:00' }, { d: 4, start: '08:00', end: '09:30' }] },
    { code: 'OOP', name: 'Object-Oriented Programming', instructor: 'Jonelle Angelo Cenita', room: 'TBA', slots: [{ d: 2, start: '13:00', end: '15:00' }, { d: 2, start: '15:00', end: '18:00' }] },
    { code: 'HCI', name: 'Human-Computer Interaction', instructor: 'Jocelyn Ocampo', room: 'TBA', slots: [{ d: 4, start: '10:00', end: '12:00' }, { d: 5, start: '10:00', end: '12:00' }, { d: 5, start: '13:00', end: '14:00' }] },
    { code: 'DSA', name: 'Data Structures and Algorithms', instructor: 'Kar-El Paulino', room: 'TBA', slots: [{ d: 4, start: '13:00', end: '15:00' }, { d: 5, start: '14:00', end: '17:00' }] },
    { code: 'PATHFIT3', name: 'P.E./PATHFIT 3: Individual-Dual Sports', instructor: 'Billy Joe Salumbides', room: 'TBA', slots: [{ d: 4, start: '15:00', end: '17:00' }] },
    { code: 'COMM', name: 'Principles of Communication', instructor: 'Jocelyn Enrile', room: 'TBA', slots: [{ d: 5, start: '07:00', end: '10:00' }] }
  ];

  const COLORS = ['#0057B8', '#d97706', '#0f9d6b', '#8b3ffc', '#d12771', '#0891b2', '#e11d48', '#65a30d'];

  const slotsOf = s => (s.slots && s.slots.length) ? s.slots : (s.days || []).map(d => ({ d, start: s.start, end: s.end }));
  const hasDay = (s, wd) => slotsOf(s).some(x => x.d === wd);
  const firstStart = s => slotsOf(s).map(x => x.start).sort()[0] || '';
  const entriesOn = wd => { const out = []; S.subjects.forEach(s => slotsOf(s).forEach(x => { if (x.d === wd) out.push(Object.assign({}, s, { start: x.start, end: x.end })); })); return out.sort((a, b) => a.start.localeCompare(b.start)); };
  const schedGroups = s => { const m = new Map(); slotsOf(s).slice().sort((a, b) => a.d - b.d).forEach(x => { const k = x.start + '-' + x.end; if (!m.has(k)) m.set(k, { start: x.start, end: x.end, days: [] }); m.get(k).days.push(x.d); }); return Array.from(m.values()).sort((a, b) => (a.days[0] || 7) - (b.days[0] || 7) || a.start.localeCompare(b.start)); };
  const schedText = s => schedGroups(s).map(g => `${daysLabel(g.days)} ${fmtTime(g.start)}-${fmtTime(g.end)}`).join(', ');

  function seed() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const settings = {
      term: '2026-2027 1st Term', maxAbs: 3, lateMin: 15, sessionMin: 10,
      termStart: ymd(addDays(today, -42)), periodWeeks: 4, dark: false
    };
    const students = SEED_STUDENTS.slice(0, 3).map((name, i) => ({ id: `02000${String(214000 + i * 37).padStart(6, '0')}`, name }));
    const subjects = SEED_SUBJECTS.map((s, i) => Object.assign({}, s, { color: COLORS[i % COLORS.length] }));
    const rnd = mulberry32(2026);
    const prop = students.map((_, i) => [4, 13, 22].includes(i) ? 0.22 : [1, 8, 17, 26].includes(i) ? 0.12 : 0.03);
    const records = {};
    for (let d = parse(settings.termStart); d < today; d = addDays(d, 1)) {
      subjects.forEach(sub => {
        if (!hasDay(sub, d.getDay())) return;
        const rec = {};
        students.forEach((st, i) => {
          const r = rnd(); let s = 'P';
          if (r < prop[i]) s = 'A';
          else if (r < prop[i] + 0.07) s = 'L';
          else if (r < prop[i] + 0.095) s = 'E';
          rec[st.id] = { s };
          if (s === 'E') rec[st.id].n = 'Medical certificate submitted';
          if (s === 'L' && rnd() < 0.3) rec[st.id].n = 'Traffic';
        });
        records[`${ymd(d)}|${sub.code}`] = rec;
      });
    }
    // A couple of sample excuse requests
    const excuses = [];
    const st4 = students[2];
    const keys = Object.keys(records).sort().reverse();
    for (const k of keys) {
      if (records[k][st4.id] && records[k][st4.id].s === 'A') {
        const i = k.indexOf('|');
        excuses.push({ id: uid(), sid: st4.id, subject: k.slice(i + 1), date: k.slice(0, i), reason: 'I had a fever and went to the clinic.', hasDoc: true, status: 'pending', createdAt: Date.now() });
        break;
      }
    }
    return { v: 1, settings, students, subjects, records, sessions: [], excuses };
  }

  /* =====================================================================
     State
     ===================================================================== */
  const SCHED_FIX = { 'RIZAL': [{ d: 1, start: '12:30', end: '14:30' }, { d: 2, start: '11:00', end: '12:00' }], 'OS': [{ d: 1, start: '14:30', end: '16:30' }, { d: 2, start: '08:00', end: '11:00' }], 'RPH': [{ d: 1, start: '16:30', end: '18:00' }, { d: 4, start: '08:00', end: '09:30' }], 'OOP': [{ d: 2, start: '13:00', end: '15:00' }, { d: 2, start: '15:00', end: '18:00' }], 'HCI': [{ d: 4, start: '10:00', end: '12:00' }, { d: 5, start: '10:00', end: '12:00' }, { d: 5, start: '13:00', end: '14:00' }], 'DSA': [{ d: 4, start: '13:00', end: '15:00' }, { d: 5, start: '14:00', end: '17:00' }], 'PATHFIT3': [{ d: 4, start: '15:00', end: '17:00' }], 'COMM': [{ d: 5, start: '07:00', end: '10:00' }] };
  function migrateSched(d) {
    if (!d) return false; let ch = false;
    if (d.sched !== 3) {
      (d.subjects || []).forEach(s => { const f = SCHED_FIX[s.code]; if (f) { s.slots = f.map(x => Object.assign({}, x)); delete s.days; delete s.start; delete s.end; } });
      d.sched = 3; ch = true;
    }
    if (d.roster !== 3) {
      const keep = new Set((d.students || []).slice(0, 3).map(x => x.id));
      d.students = (d.students || []).filter(x => keep.has(x.id));
      Object.keys(d.records || {}).forEach(k => { Object.keys(d.records[k]).forEach(id => { if (!keep.has(id)) delete d.records[k][id]; }); });
      d.excuses = (d.excuses || []).filter(x => keep.has(x.sid));
      d.roster = 3; ch = true;
    }
    return ch;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); if (d && d.v === 1 && d.students && d.subjects && d.records && !d.subjects.some(s => s.code === 'IT2503')) { d.sessions = d.sessions || []; d.excuses = d.excuses || []; if (migrateSched(d)) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } } return d; } }
    } catch (e) { /* fall through to seed */ }
    const d = seed(); d.sched = 3; d.roster = 3; try { const old = JSON.parse(localStorage.getItem(KEY) || '{}'); if (old.settings && old.settings.dark) d.settings.dark = true; } catch (e) { /* ignore */ }
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
    return d;
  }
  let saveWarned = false;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { if (!saveWarned) { saveWarned = true; toast('Could not save. Your browser may be blocking storage.', 'err'); } }
    syncPush();
  }
  /* ---- live sync (only when the page is served by server.js) ---- */
  var sync = { ws: null, ready: false, base: null, lan: [], on: false };
  const clone = o => JSON.parse(JSON.stringify(o));
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const keyOf = arr => (arr.length && arr.every(e => isObj(e) && e.id !== undefined) ? 'id' : arr.length && arr.every(e => isObj(e) && e.code !== undefined) ? 'code' : null);
  function diff(a, b, p, ops) {
    if (isObj(a) && isObj(b)) {
      for (const k in b) {
        if (p.length === 1 && p[0] === 'settings' && k === 'dark') continue;
        if (!(k in a)) ops.push({ p: p.concat(k), v: b[k] }); else diff(a[k], b[k], p.concat(k), ops);
      }
      for (const k in a) if (!(k in b)) ops.push({ p: p.concat(k), d: 1 });
      return;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      const ka = keyOf(a) || keyOf(b);
      if (ka && (!a.length || keyOf(a) === ka) && (!b.length || keyOf(b) === ka)) {
        const ma = new Map(a.map(e => [e[ka], e])), mb = new Map(b.map(e => [e[ka], e]));
        mb.forEach((e, id) => { const seg = { [ka]: id }; if (!ma.has(id)) ops.push({ p: p.concat([seg]), v: e }); else diff(ma.get(id), e, p.concat([seg]), ops); });
        ma.forEach((e, id) => { if (!mb.has(id)) ops.push({ p: p.concat([{ [ka]: id }]), d: 1 }); });
        return;
      }
    }
    if (JSON.stringify(a) !== JSON.stringify(b)) ops.push({ p, v: b });
  }
  function step(cur, seg) {
    if (seg && typeof seg === 'object') { if (!Array.isArray(cur)) return undefined; const k = Object.keys(seg)[0]; return cur.find(e => e && e[k] === seg[k]); }
    return cur == null ? undefined : cur[seg];
  }
  function applyOps(root, ops) {
    for (const op of ops) {
      const p = op.p; let cur = root, ok = true;
      for (let i = 0; i < p.length - 1; i++) {
        let nx = step(cur, p[i]);
        if (nx === undefined) { if (typeof p[i] === 'string' && isObj(cur) && !op.d) nx = cur[p[i]] = {}; else { ok = false; break; } }
        cur = nx;
      }
      if (!ok || cur == null) continue;
      const last = p[p.length - 1];
      if (last && typeof last === 'object') {
        if (!Array.isArray(cur)) continue;
        const k = Object.keys(last)[0]; const i = cur.findIndex(e => e && e[k] === last[k]);
        if (op.d) { if (i >= 0) cur.splice(i, 1); } else if (i >= 0) cur[i] = clone(op.v); else cur.push(clone(op.v));
      } else if (op.d) delete cur[last]; else cur[last] = clone(op.v);
    }
  }
  function syncPush() {
    if (!sync.ready || !sync.ws || sync.ws.readyState !== 1) return;
    const ops = []; diff(sync.base, S, [], ops);
    if (!ops.length) return;
    sync.ws.send(JSON.stringify({ t: 'patch', ops }));
    sync.base = clone(S);
  }

  let S = load();
  let me = lsGet('localStorage', 'attendxpress.me');
  let role = lsGet('sessionStorage', 'axp.role') || lsGet('localStorage', 'attendxpress.role') || 'student';
  const ui = {
    view: null, subj: null, date: todayStr(), q: '', sort: 'name', rf: 'all', openSubj: null,
    histSubj: 'all', histMonth: todayStr().slice(0, 7),
    repSubj: 'all', repType: 'term', repDate: todayStr(), repSortK: null, repSortDir: 1, repSem: '1st'
  };
  let modalClean = null;

  /* ---- data helpers ---- */
  const student = id => S.students.find(s => s.id === id);
  const subject = code => S.subjects.find(s => s.code === code);
  const key = (code, date) => `${date}|${code}`;
  const splitKey = k => { const i = k.indexOf('|'); return { date: k.slice(0, i), code: k.slice(i + 1) }; };
  const activeSessions = () => S.sessions.filter(s => s.expiresAt > Date.now());
  const sessionFor = (code, date) => activeSessions().find(s => s.subject === code && s.date === date);

  function stats(sid, codes, from, to) {
    const c = { P: 0, L: 0, A: 0, E: 0 };
    for (const k in S.records) {
      const { date, code } = splitKey(k);
      if (codes && !codes.includes(code)) continue;
      if (from && date < from) continue;
      if (to && date > to) continue;
      const m = S.records[k][sid];
      if (m && m.s && c[m.s] !== undefined) c[m.s]++;
    }
    const total = c.P + c.L + c.A + c.E;
    const den = c.P + c.L + c.A;
    return Object.assign(c, { total, pct: den ? Math.round((c.P + c.L) / den * 100) : 100 });
  }
  const levelOf = abs => { const m = S.settings.maxAbs; return abs >= m ? 'crit' : abs >= Math.max(1, m - 1) ? 'warn' : 'ok'; };
  const LEVEL_LABEL = { ok: 'Good standing', warn: 'Warning', crit: 'Critical' };
  const levelBadge = abs => { const l = levelOf(abs); return `<span class="badge ${l}">${LEVEL_LABEL[l]}</span>`; };
  const RANK = { ok: 0, warn: 1, crit: 2 };
  function remainingText(abs) {
    const left = S.settings.maxAbs - abs;
    if (left <= 0) return `You reached the limit of ${S.settings.maxAbs} absences. Please talk to your instructor right away.`;
    return `${plural(left, 'absence')} left before FDA`;
  }

  /* =====================================================================
     UI plumbing: toast, modal
     ===================================================================== */
  const dismissed = (() => {
    const day = ymd(new Date()); let items = [];
    try { const o = JSON.parse(localStorage.getItem('attendxpress.dismissed') || '{}'); if (o.day === day) items = o.items || []; } catch (e) { /* ignore */ }
    const set = new Set(items);
    set.persist = () => { try { localStorage.setItem('attendxpress.dismissed', JSON.stringify({ day, items: Array.from(set) })); } catch (e) { /* ignore */ } };
    return set;
  })();
  function addNoticeClose() {
    document.querySelectorAll('.notice:not([data-x])').forEach(n => {
      const k = n.textContent.trim();
      if (dismissed.has(k)) { n.remove(); return; }
      n.dataset.x = '1'; n.classList.add('has-x');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'x-btn'; b.setAttribute('aria-label', 'Dismiss'); b.innerHTML = ic('x');
      b.addEventListener('click', () => { dismissed.add(k); dismissed.persist(); n.remove(); });
      n.appendChild(b);
    });
  }
  function toast(msg, type) {
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    const tx = document.createElement('span'); tx.textContent = msg; el.appendChild(tx);
    const x = document.createElement('button'); x.type = 'button'; x.className = 'x-btn'; x.setAttribute('aria-label', 'Dismiss'); x.innerHTML = ic('x');
    x.addEventListener('click', () => el.remove()); el.appendChild(x);
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }
  function openModal(html) {
    if (modalClean) { modalClean(); modalClean = null; }
    $('#modalBox').innerHTML = html;
    $('#modal').hidden = false;
    const f = $('#modalBox').querySelector('input:not([type=hidden]),select,textarea');
    if (f && window.matchMedia('(min-width: 640px)').matches) f.focus();
  }
  function closeModal() {
    if (modalClean) { modalClean(); modalClean = null; }
    $('#modal').hidden = true; $('#modalBox').innerHTML = '';
  }
  const modalHead = title => `<h2><span>${title}</span><button class="icon-btn" data-act="closeModal" aria-label="Close">${ic('x')}</button></h2>`;
  function confirmModal(msg, yesLabel, onYes, danger) {
    openModal(`${modalHead('Please confirm')}<p>${msg}</p>
      <div class="actions"><button class="btn" data-act="closeModal">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" id="confirmYes">${esc(yesLabel)}</button></div>`);
    $('#confirmYes').addEventListener('click', () => { closeModal(); onYes(); });
  }

  /* =====================================================================
     Navigation + render
     ===================================================================== */
  const NAV = {
    student: [['home', 'Home', 'home'], ['subjects', 'Subjects', 'book'], ['history', 'Attendance', 'calendar'], ['excuses', 'Excuses', 'file']],
    instructor: [['overview', 'Overview', 'layout'], ['sheet', 'Attendance', 'check'], ['requests', 'Requests', 'file'], ['reports', 'Reports', 'chart'], ['class', 'Class', 'users']]
  };
  const pendingCount = () => S.excuses.filter(x => x.status === 'pending').length;
  const unseenDecisions = () => S.excuses.filter(x => x.sid === me && x.status !== 'pending' && x.seen === false);

  let lastViewKey = null, hadSession = false;
  function render() {
    document.documentElement.dataset.theme = S.settings.dark ? 'dark' : 'light';
    $('#termLabel').textContent = S.settings.term = String(S.settings.term || '').replace(/\b(\d)(st|nd|rd) Semester\b/i, '$1$2 Term').replace(/^1st Term, A\.Y\. (\d{4}-\d{4})$/i, '$1 1st Term');
    $$('.role-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.role === role)));
    if (me && !student(me)) { me = null; lsSet('localStorage', 'attendxpress.me', ''); }
    if (role === 'student' && me && ui.view === 'excuses' && unseenDecisions().length) { unseenDecisions().forEach(x => { x.seen = true; }); save(); }
    const items = NAV[role];
    if (!ui.view || !items.some(i => i[0] === ui.view)) ui.view = items[0][0];
    if (!ui.subj || !subject(ui.subj)) ui.subj = S.subjects[0] ? S.subjects[0].code : null;
    if (!ui.histSubj || (ui.histSubj !== 'all' && !subject(ui.histSubj))) ui.histSubj = 'all';
    if (ui.repSubj !== 'all' && !subject(ui.repSubj)) ui.repSubj = 'all';

    $('#nav').innerHTML = items.map(([id, label, icon]) => {
      const count = id === 'requests' ? pendingCount() : (id === 'excuses' && role === 'student' ? unseenDecisions().length : 0);
      return `<button data-act="nav" data-view="${id}" ${ui.view === id ? 'aria-current="page"' : ''}>${ic(icon)}<span class="lbl">${label}</span>${count ? `<span class="count" aria-label="${count} new">${count}</span>` : ''}</button>`;
    }).join('');

    const views = {
      student: { home: viewHome, subjects: viewSubjects, history: viewHistory, excuses: viewExcuses },
      instructor: { overview: viewOverview, sheet: viewSheet, requests: viewRequests, reports: viewReports, class: viewClass }
    };
    let html;
    if (role === 'student' && !me && S.students.length) html = viewPick();
    else html = isSimple() ? viewSimple() : views[role][ui.view]();
    document.documentElement.classList.toggle('simple', isSimple());
    const vk = role + '|' + (isSimple() ? 'simple' : ui.view) + '|' + me, same = vk === lastViewKey, sy = window.scrollY; lastViewKey = vk;
    $('#main').classList.toggle('no-anim', same);
    $('#main').innerHTML = html;
    if (same) window.scrollTo(0, sy);
    const ses = $('.session'); if (ses && !hadSession) ses.classList.add('enter'); hadSession = !!ses;
    if (ui.view === 'sheet' && role === 'instructor') renderRoster();
    tickClock(); addNoticeClose(); deckLayout();
  }

  /* =====================================================================
     STUDENT VIEWS
     ===================================================================== */
  function viewPick() {
    return `<section class="page"><div class="card stack">
      <h1>Welcome! Who are you?</h1>
      <p class="muted">Pick your name once. This device will remember it. Not on the list? Ask your instructor to add you in the Class tab.</p>
      <form data-form="pick" class="stack">
        <label class="field"><span class="lbl">Your name</span>
          <select name="sid" required><option value="">Choose your name...</option>
          ${S.students.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>
        <button class="btn primary big" type="submit">Continue</button>
      </form></div></section>`;
  }

  function classRow(s, rec, now, today) {
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const sess = sessionFor(s.code, today);
    let tag;
    if (rec && rec.s) tag = sBadge(rec.s);
    else if (sess) tag = '<span class="badge info">Check-in open</span>';
    else if (toMin(s.start) <= nowMin && nowMin < toMin(s.end)) tag = '<span class="badge info">Happening now</span>';
    else if (nowMin >= toMin(s.end)) tag = '<span class="badge none">No record</span>';
    else tag = '<span class="badge none">Upcoming</span>';
    return `<div class="class-item">
      <div class="class-time">${fmtTime(s.start)}<small>to ${fmtTime(s.end)}</small></div>
      <div class="class-body"><strong>${esc(s.code)} - ${esc(s.name)}</strong><small>${esc(s.room)} - ${esc(s.instructor)}</small></div>
      ${tag}</div>`;
  }

  function nextClassText(now) {
    for (let i = 1; i <= 7; i++) {
      const wd = (now.getDay() + i) % 7;
      const list = entriesOn(wd);
      if (list.length) return `Next class: ${DOW[wd]}, ${list[0].code} at ${fmtTime(list[0].start)} (${esc(list[0].room)})`;
    }
    return '';
  }

  /* ---- simple view (students on phones) ---- */
  const mq = window.matchMedia ? window.matchMedia('(max-width: 559px)') : { matches: false };
  const isSimple = () => role === 'student' && !!me && mq.matches && lsGet('localStorage', 'attendxpress.simple') !== '0';
  /* stacked card carousel (simple view) */
  let deckIdx = 0, deckPause = 0, deckSeeded = false;
  const DECK = [[0, 0, 0, 1], [-12, 5, -7, .97], [12, 3, 6, .94], [-5, 8, -11, .91]];
  function deckLayout() {
    const cards = $$('#deck .deck-card'), n = cards.length; if (!n) return;
    cards.forEach((c, i) => {
      const k = (i - deckIdx + n) % n, last = n > 3 && k === n - 1;
      const p = DECK[last ? 3 : Math.min(k, 2)], vis = k <= 2 || last;
      c.style.setProperty('--x', p[0] + 'px'); c.style.setProperty('--y', p[1] + 'px'); c.style.setProperty('--r', p[2] + 'deg'); c.style.setProperty('--s', p[3]);
      c.style.zIndex = last ? 1 : 20 - k; c.classList.toggle('far', !vis); c.classList.toggle('top', k === 0); c.classList.toggle('next', k === 1); c.classList.remove('out');
    });
  }
  let deckBusy = false;
  function deckNext() {
    const n = S.subjects.length; if (!n || deckBusy) return;
    const top = $('#deck .deck-card.top'); deckPause = Date.now() + 30000;
    if (!top || n < 2) { deckIdx = (deckIdx + 1) % n; deckLayout(); return; }
    deckBusy = true; top.classList.add('out'); top.style.zIndex = 40;
    setTimeout(() => { deckIdx = (deckIdx + 1) % n; deckLayout(); setTimeout(() => { deckBusy = false; }, 500); }, 340);
  }
  function deckPrev() { const n = S.subjects.length; if (!n || deckBusy) return; deckIdx = (deckIdx - 1 + n) % n; deckPause = Date.now() + 30000; deckLayout(); }
  setInterval(() => {
    if (!$('#deck') || Date.now() < deckPause || document.hidden) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    deckNext();
  }, 30000);
  let deckX = null;
  document.addEventListener('pointerdown', e => { deckX = e.target.closest && e.target.closest('#deck') && !e.target.closest('.deck-reset') ? e.clientX : null; });
  let deckSwiped = false;
  document.addEventListener('pointerup', e => {
    if (deckX === null) return; const dx = e.clientX - deckX; deckX = null;
    if (Math.abs(dx) > 28) { deckSwiped = true; if (dx < 0) deckNext(); else deckPrev(); }
  });
  document.addEventListener('click', e => {
    const d = e.target.closest && e.target.closest('#deck'); if (!d || e.target.closest('.deck-reset')) return;
    if (deckSwiped) { deckSwiped = false; return; }
    const top = $('#deck .deck-card.top'), btn = $('.checkin');
    if (top && top.contains(e.target) && top.classList.contains('current') && btn && !btn.disabled) { deckPause = Date.now() + 30000; openCheckin(); }
    else deckNext();
  });

  const excusable = sid => {
    const taken = new Set(S.excuses.filter(x => x.sid === sid && x.status !== 'declined').map(x => `${x.subject}|${x.date}`));
    const list = [];
    for (const k in S.records) { const { date: d, code: c } = splitKey(k); const mk = S.records[k][sid]; if (mk && mk.s === 'A' && !taken.has(`${c}|${d}`)) list.push({ d, c }); }
    return list.sort((a, b) => b.d.localeCompare(a.d));
  };
  const SLIP_URL = 'https://sti-admission.vercel.app/';
  const ciButton = (act, ciDone, ciReq, slip, exc, allIn) => exc
    ? `<button class="checkin excuse${exc.sent ? ' done' : ''}" data-act="openExcuse" data-code="${esc(exc.code)}" data-date="${exc.date}"${exc.sent ? ' disabled aria-disabled="true"' : ''}><span class="checkin-tx"><strong>${exc.sent ? 'Excuse sent' : 'Excuse'}</strong></span></button>`
    : slip
      ? `<a class="checkin slip" href="${SLIP_URL}" target="_blank" rel="noopener"><span class="checkin-tx"><strong>Admission slip</strong></span></a>`
      : `<button class="checkin ${act.length && !ciDone ? 'open' : ''}${ciDone ? ' done' : ''}" data-act="openCheckin"${ciDone ? ' disabled aria-disabled="true"' : ''}>
        <span class="checkin-tx"><strong>${ciReq ? 'Request sent' : allIn || 'Check in'}</strong></span>
      </button>`;
  const DEMO_HL = false;
  const esc0 = s => String(s == null ? '' : s);
  function viewSimple() {
    const st = student(me), now = new Date(), today = todayStr();
    const todays = entriesOn(now.getDay());
    const act = activeSessions().filter(s => s.date === today);
    const marked = c => { const r = S.records[key(c, today)]; const v = r && r[st.id]; return !!(v && v.s && v.s !== 'A'); };
    const ciList = act.length ? act.map(s => s.subject) : Array.from(new Set(todays.map(s => s.code)));
    const ciReq = !act.length && S.excuses.some(x => x.kind === 'checkin' && x.sid === st.id && x.status === 'pending' && x.date === today);
    const notYet = !act.length && !todays.some(e => toMin(e.start) <= now.getHours() * 60 + now.getMinutes());
    const ciDone = ciReq || notYet || (ciList.length > 0 && ciList.every(marked)) || (!act.length && ciList.length === 0);
    const stOf = c => { const r = S.records[key(c, today)]; const v = r && r[st.id]; return v && v.s; };
    const allIn = ciList.length > 0 && ciList.every(marked);
    const nm = now.getHours() * 60 + now.getMinutes(), started = new Set(todays.filter(e => toMin(e.start) <= nm).map(e => e.code));
    const ready = !act.length && (ciList.length === 0 || ciList.every(c => marked(c) || stOf(c) === 'A'));
    const absToday = !act.length ? S.subjects.map(x => x.code).filter(c => started.has(c) && stOf(c) === 'A') : [];
    const unsent = absToday.find(c => !S.excuses.some(x => x.sid === st.id && x.subject === c && x.date === today && x.status !== 'declined'));
    const exc = !absToday.length ? null : unsent ? { code: unsent, date: today, sent: false } : { code: absToday[0], date: today, sent: true };
    const slip = !exc && !act.length && ciList.some(c => started.has(c) && stOf(c) === 'L');
    const overall = stats(st.id, null);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const curCode = (act[0] && act[0].subject) || (todays.find(s => toMin(s.start) <= nowMin && nowMin < toMin(s.end)) || {}).code;
    const curIdx = Math.max(0, S.subjects.findIndex(s => s.code === curCode));
    if (!deckSeeded) { deckSeeded = true; deckIdx = curIdx; }
    let head, sub;
    const dec = unseenDecisions().filter(x => x.date === today).sort((p, q) => q.createdAt - p.createdAt)[0];
    if (dec) { head = (dec.kind === 'checkin' ? 'Check-in ' : 'Excuse ') + dec.status + '.'; sub = dec.status === 'approved' ? esc0(dec.subject) + ' - marked ' + (dec.kind === 'checkin' ? 'Present' : 'Excused') + '.' : esc0(dec.subject) + ' - ask your instructor.'; }
    else if (ciReq) { head = 'Request sent.'; sub = 'Waiting for your instructor to check you in.'; }
    else if (exc && exc.date === today) { head = exc.sent ? 'Excuse sent.' : "You're absent for " + exc.code + '.'; sub = exc.sent ? 'Waiting for your instructor.' : 'You can send an excuse to your instructor.'; }
    else if (slip) { head = "You're late for " + ciList.find(c => started.has(c) && stOf(c) === 'L') + '.'; sub = 'Get an admission slip to enter class.'; }
    else if (ciDone && !notYet && (act.length || ciList.length)) { head = "You're checked in."; sub = 'Nothing else to do. Enjoy your class.'; }
    else if (act.length) { head = 'Check-in is open.'; sub = ''; }
    else if (notYet && todays.length) { const f = todays.slice().sort((p, q) => toMin(p.start) - toMin(q.start))[0]; head = 'No class yet.'; sub = 'Check-in opens when ' + f.code + ' starts at ' + fmtTime(f.start) + '.'; }
    else if (todays.length) { head = 'Not checked in yet.'; sub = 'Your instructor has not opened check-in. You can send a request.'; }
    else { head = 'No classes today.'; sub = ''; }
    const lv = S.subjects.reduce((m, s) => { const l = levelOf(stats(st.id, [s.code]).A); return l === 'crit' ? 'crit' : (l !== 'ok' && m !== 'crit' ? 'warn' : m); }, 'ok');
    return `<section class="page simple-page">
      ${ciButton(act, ciDone, ciReq, slip, exc, (() => { const m = S.subjects.map(x => stOf(x.code)).filter(v => v && v !== 'A'); return (allIn || (ciDone && !ciReq && m.length)) ? (m.length && m.every(v => v === 'E') ? 'Excused' : 'Checked in') : ''; })())}
      <div class="sv-center">
        <div class="deck" id="deck" data-cur="${curIdx}"><button type="button" class="deck-reset" data-act="deckReset" aria-label="Back to current subject" title="Back to current subject">${ic('rotatecw')}</button>${S.subjects.map((s, k) => {
      const sx = stats(st.id, [s.code]); return `<div class="deck-card${s.code === curCode ? ' current' : ''}" data-i="${k}" style="--c:${esc(s.color || '#0057B8')}">
          <div class="dc-code">${esc(s.code)}${s.code === curCode ? '<span class="dc-now">NOW</span>' : ''}</div>
          <div class="dc-name">${esc(s.name)}</div>
          <div class="dc-meta">${schedGroups(s).map((g, gi) => { const on = g.days.includes(now.getDay()) && toMin(g.start) <= nowMin && nowMin < toMin(g.end); return `<div class="dc-slot${on || (DEMO_HL && gi === 0) ? ' hl' : ''}"><span>${g.days.map(d => DOW[d]).join(', ')}</span><span>${fmtTime(g.start)} - ${fmtTime(g.end)}</span></div>`; }).join('')}<span>${esc(s.room)}</span><span>${esc(s.instructor)}</span></div>
          <div class="dc-abs"><span><i title="Present">P</i><b class="kp">${sx.P}</b></span><span><i title="Late">L</i><b class="kl">${sx.L}</b></span><span><i title="Absent">A</i><b class="ka">${sx.A}</b></span><span><i title="Excused">E</i><b class="ke">${sx.E}</b></span></div>
        </div>`;
    }).join('')}</div>
        <h1>${esc(head.replace(/\.$/, ''))}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}
      </div>
      ${todays.length ? `<div class="card flush"><div class="card-title"><h2>Today</h2></div>${todays.map(s => classRow(s, (S.records[key(s.code, today)] || {})[st.id], now, today)).join('')}</div>` : ''}
      <div class="sv-foot"><span>${overall.pct}% attendance - <span class="${lv === 'crit' ? 'abs-crit' : lv === 'warn' ? 'abs-warn' : ''}">${plural(overall.A, 'absence')}</span> - ${overall.L} late</span><button type="button" class="link-btn" data-act="fullView">Full view</button></div>
    </section>`;
  }

  function viewHome() {
    const st = student(me); const now = new Date(); const today = todayStr();
    const todays = entriesOn(now.getDay());
    const act = activeSessions().filter(s => s.date === today);
    const overall = stats(st.id, null);
    const marked = c => { const r = S.records[key(c, today)]; const v = r && r[st.id]; return !!(v && v.s && v.s !== 'A'); };
    const ciList = act.length ? act.map(s => s.subject) : Array.from(new Set(todays.map(s => s.code)));
    const ciReq = !act.length && S.excuses.some(x => x.kind === 'checkin' && x.sid === st.id && x.status === 'pending' && x.date === today);
    const notYet = !act.length && !todays.some(e => toMin(e.start) <= now.getHours() * 60 + now.getMinutes());
    const ciDone = ciReq || notYet || (ciList.length > 0 && ciList.every(marked)) || (!act.length && ciList.length === 0);
    const stOf = c => { const r = S.records[key(c, today)]; const v = r && r[st.id]; return v && v.s; };
    const allIn = ciList.length > 0 && ciList.every(marked);
    const nm = now.getHours() * 60 + now.getMinutes(), started = new Set(todays.filter(e => toMin(e.start) <= nm).map(e => e.code));
    const ready = !act.length && (ciList.length === 0 || ciList.every(c => marked(c) || stOf(c) === 'A'));
    const absToday = !act.length ? S.subjects.map(x => x.code).filter(c => started.has(c) && stOf(c) === 'A') : [];
    const unsent = absToday.find(c => !S.excuses.some(x => x.sid === st.id && x.subject === c && x.date === today && x.status !== 'declined'));
    const exc = !absToday.length ? null : unsent ? { code: unsent, date: today, sent: false } : { code: absToday[0], date: today, sent: true };
    const slip = !exc && !act.length && ciList.some(c => started.has(c) && stOf(c) === 'L');
    const alerts = S.subjects.map(s => ({ s, st: stats(st.id, [s.code]) })).filter(x => levelOf(x.st.A) !== 'ok');
    const decided = unseenDecisions().map(x => `<div class="notice ${x.status === 'approved' ? 'info' : 'crit'}" data-act="nav" data-view="excuses" style="cursor:pointer">${ic(x.status === 'approved' ? 'check' : 'alert')}<div><strong>${x.kind === 'checkin' ? 'Check-in request' : 'Excuse request'} ${x.status}</strong><br>${esc(x.subject)} - ${esc(fmtDate(x.date))}${x.status === 'approved' ? (x.kind === 'checkin' ? '. You are marked Present.' : '. You are marked Excused.') : '. Your instructor declined it.'}</div></div>`).join('');
    return `<section class="page">
      ${ciButton(act, ciDone, ciReq, slip, exc, (() => { const m = S.subjects.map(x => stOf(x.code)).filter(v => v && v !== 'A'); return (allIn || (ciDone && !ciReq && m.length)) ? (m.length && m.every(v => v === 'E') ? 'Excused' : 'Checked in') : ''; })())}
      <div class="banner">
        <div><h1>Hi, ${esc(givenName(st.name))}!</h1>
        <p>${esc(fmtDate(today, true))}</p></div>
      </div>
      ${decided}
      ${alerts.map(a => {
      const l = levelOf(a.st.A);
      return `<div class="notice ${l === 'crit' ? 'crit' : 'warn'}">${ic('alert')}<div><strong>${esc(a.s.code)} - ${l === 'crit' ? 'FDA risk' : 'Warning'}</strong><br>You have ${plural(a.st.A, 'absence')}. ${esc(remainingText(a.st.A))}</div></div>`;
    }).join('')}
      <div class="stats">
        <div class="stat"><span class="num">${overall.pct}%</span><span class="cap">Attendance</span></div>
        <div class="stat"><span class="num">${overall.A}</span><span class="cap">Absences</span></div>
        <div class="stat"><span class="num">${overall.L}</span><span class="cap">Times late</span></div>
      </div>
      <div class="card flush">
        <div class="card-title"><h2>Today's classes</h2></div>
        ${todays.length ? todays.map(s => classRow(s, (S.records[key(s.code, today)] || {})[st.id], now, today)).join('')
        : `<div class="empty">${ic('party')}<p>No classes today. Enjoy your day!</p><small>${nextClassText(now)}</small></div>`}
      </div>
      ${mq.matches ? '<button type="button" class="link-btn sv-toggle" data-act="simpleView">Simplified</button>' : ''}
    </section>`;
  }

  function ringSvg(pct, level) {
    const C = 2 * Math.PI * 36; const col = level === 'crit' ? 'var(--a)' : level === 'warn' ? 'var(--l)' : 'var(--p)';
    return `<div class="ring"><svg viewBox="0 0 90 90"><circle class="bg" cx="45" cy="45" r="36"/><circle class="fg" cx="45" cy="45" r="36" stroke="${col}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct / 100)).toFixed(1)}"/></svg><div class="pct">${pct}%</div></div>`;
  }

  function viewSubjects() {
    const st = student(me);
    return `<section class="page"><div class="page-head"><div><h1>My subjects</h1><p>FDA limit: ${S.settings.maxAbs} absences per subject. Tap a subject for details.</p></div></div>
      <div class="grid cols-2 subj-grid">${S.subjects.slice().sort((p, q) => (q.code === ui.openSubj) - (p.code === ui.openSubj)).map(s => {
      const x = stats(st.id, [s.code]); const l = levelOf(x.A); const open = ui.openSubj === s.code;
      let more = '';
      if (open) {
        const rows = [];
        for (const k in S.records) { const sp = splitKey(k); const m = S.records[k][st.id]; if (sp.code === s.code && m && m.s && m.s !== 'P') rows.push({ date: sp.date, s: m.s, n: m.n }); }
        rows.sort((p, q) => q.date.localeCompare(p.date));
        more = `<div class="subj-more"><small>${esc(schedText(s))} - ${esc(s.room)} - ${esc(s.instructor)}</small>
            ${rows.length ? `<div class="subj-log">${rows.slice(0, 12).map(r => `<div class="list-row"><span>${esc(fmtDate(r.date))}${r.n ? ` <small>- ${esc(r.n)}</small>` : ''}</span>${sBadge(r.s)}</div>`).join('')}</div>` : '<small>No late, absent or excused records.</small>'}</div>`;
      }
      return `<article class="card subj-ring ${open ? 'open' : ''}" data-act="subjOpen" data-code="${esc(s.code)}" role="button" tabindex="0" aria-expanded="${open}">
          ${ringSvg(x.pct, l)}
          <div class="subj-info">
            <div class="subj-top"><strong>${esc(s.code)}</strong>${l !== 'ok' ? levelBadge(x.A) : ''}</div>
            <div class="sname">${esc(s.name)}</div>
            <div class="cnts"><span>${x.P} present</span><span>${x.L} late</span><span>${x.A} absent</span><span>${x.E} excused</span></div>
            <small class="left-l">${esc(remainingText(x.A))}</small>
            <small class="left-s">${x.A >= S.settings.maxAbs ? 'Limit reached' : (S.settings.maxAbs - x.A) + ' absences left'}</small>
          </div>
          ${more}</article>`;
    }).join('')}</div></section>`;
  }

  function dayStatus(sid, date, codes) {
    let w = null;
    const order = { A: 4, L: 3, E: 2, P: 1 };
    codes.forEach(c => { const m = (S.records[key(c, date)] || {})[sid]; if (m && m.s && (!w || order[m.s] > order[w])) w = m.s; });
    return w;
  }

  function viewHistory() {
    const st = student(me);
    const codes = ui.histSubj === 'all' ? S.subjects.map(s => s.code) : [ui.histSubj];
    const [y, m] = ui.histMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1); const daysIn = new Date(y, m, 0).getDate();
    let cells = '';
    for (let i = 0; i < first.getDay(); i++) cells += '<div class="day out"></div>';
    for (let d = 1; d <= daysIn; d++) {
      const ds = `${y}-${pad(m)}-${pad(d)}`; const s = dayStatus(st.id, ds, codes);
      cells += `<div class="day ${s ? STATUS[s].cls : ''} ${ds === todayStr() ? 'today' : ''}" title="${s ? STATUS[s].label : ''}">${d}</div>`;
    }
    const list = [];
    for (const k in S.records) {
      const { date, code } = splitKey(k); const mk = S.records[k][st.id];
      if (mk && mk.s && codes.includes(code)) list.push({ date, code, s: mk.s, n: mk.n });
    }
    list.sort((a, b) => b.date.localeCompare(a.date) || a.code.localeCompare(b.code));
    return `<section class="page"><div class="page-head"><div><h1>My attendance history</h1><p>Every day you were marked in class.</p></div></div>
      <div class="chips" role="group" aria-label="Filter by subject">
        <button class="chip" data-act="histSubj" data-code="all" aria-pressed="${ui.histSubj === 'all'}">All subjects</button>
        ${S.subjects.map(s => `<button class="chip" data-act="histSubj" data-code="${esc(s.code)}" aria-pressed="${ui.histSubj === s.code}">${esc(s.code)}</button>`).join('')}
      </div>
      <div class="card stack">
        <div class="row-flex"><button class="icon-btn" data-act="histPrev" aria-label="Previous month">${ic('left')}</button>
          <strong class="spacer" style="text-align:center">${first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</strong>
          <button class="icon-btn" data-act="histNext" aria-label="Next month">${ic('right')}</button></div>
        <div class="cal">${DOW.map(d => `<div class="dow">${d}</div>`).join('')}${cells}</div>
        <div class="legend">${Object.keys(STATUS).map(k => `<span><i style="background:var(--${STATUS[k].cls}-bg);border:1px solid var(--${STATUS[k].cls})"></i>${STATUS[k].label}</span>`).join('')}</div>
      </div>
      <div class="card flush">${list.length ? list.slice(0, 80).map(r => `<div class="list-row"><div><strong>${esc(fmtDate(r.date))}</strong><br><small>${esc(r.code)} - ${esc((subject(r.code) || {}).name || '')}${r.n ? ' - ' + esc(r.n) : ''}</small></div>${sBadge(r.s)}</div>`).join('')
        : '<div class="empty"><p>No records yet.</p></div>'}</div></section>`;
  }

  function viewExcuses() {
    const st = student(me);
    const mine = S.excuses.filter(x => x.sid === st.id).sort((a, b) => b.createdAt - a.createdAt);
    const taken = new Set(mine.filter(x => x.status !== 'declined').map(x => `${x.subject}|${x.date}`));
    const absences = [];
    for (const k in S.records) {
      const { date, code } = splitKey(k); const mk = S.records[k][st.id];
      if (mk && mk.s === 'A' && !taken.has(`${code}|${date}`)) absences.push({ date, code });
    }
    absences.sort((a, b) => b.date.localeCompare(a.date));
    return `<section class="page"><div class="page-head"><div><h1>Excuse requests</h1><p>Missed class for a valid reason? Send your instructor a request here.</p></div></div>
      <div class="card">${absences.length ? `<form data-form="excuse" class="stack">
        <label class="field"><span class="lbl">Which absence?</span><select name="ab" required>
          ${absences.map(a => `<option value="${esc(a.code)}|${a.date}">${esc(fmtDate(a.date))} - ${esc(a.code)}</option>`).join('')}</select></label>
        <label class="field"><span class="lbl">Reason</span><textarea name="reason" required maxlength="300" placeholder="Example: I was sick and went to the clinic."></textarea></label>
        <label class="row-flex"><input type="checkbox" name="doc"> <span>I will submit a medical certificate or letter</span></label>
        <button class="btn primary" type="submit">Send request</button></form>`
        : `<div class="empty">${ic('party')}<p>You have no absences to excuse. Nice!</p></div>`}</div>
      <div class="card flush"><div class="card-title"><h2>My requests</h2></div>
      ${mine.length ? mine.map(x => `<div class="list-row"><div><strong>${x.kind === 'checkin' ? 'Check-in request - ' : ''}${esc(x.subject)} - ${esc(fmtDate(x.date))}</strong><br><small>${esc(x.reason)}${x.hasDoc ? ' - Will submit document' : ''}</small></div>
        <span class="badge ${x.status === 'approved' ? 'p' : x.status === 'declined' ? 'a' : 'l'}">${x.status === 'approved' ? 'Approved' : x.status === 'declined' ? 'Declined' : 'Pending'}</span></div>`).join('')
        : '<div class="empty"><p>No requests yet.</p></div>'}</div></section>`;
  }

  /* ---- check-in ---- */
  function openExcuse(code, date) {
    if (!me) { toast('Pick your name first.'); return; }
    const list = excusable(me);
    if (!list.length) { toast('You have no absences to excuse.'); return; }
    openModal(`${modalHead('Request excuse')}
      <form data-form="excuse" class="stack">
        <select name="ab" aria-label="Absence" required>${list.map(a => `<option value="${esc(a.c)}|${a.d}"${a.c === code && a.d === date ? ' selected' : ''}>${esc(fmtDate(a.d))} - ${esc(a.c)}</option>`).join('')}</select>
        <textarea name="reason" required maxlength="300" aria-label="Reason" placeholder="Reason, e.g. I was sick and went to the clinic."></textarea>
        <label class="row-flex"><input type="checkbox" name="doc"> <span>I will submit a medical certificate or letter</span></label>
        <button class="btn primary sv-submit" type="submit">Send request</button>
      </form>`);
  }
  function openCheckinRequest(msg) {
    if (!me) { toast('Pick your name first.'); return; }
    const today = todayStr(), wd = new Date().getDay();
    const subs = S.subjects.filter(x => hasDay(x, wd)).sort((p, q) => firstStart(p).localeCompare(firstStart(q)));
    if (!subs.length) { toast('No classes today, so there is nothing to check in to.'); return; }
    if (!isSimple()) {
      openModal(`${modalHead('Request to check in')}
      <form data-form="checkinReq" class="stack">
        <p class="${msg ? '' : 'muted'}" style="${msg ? 'color:var(--a)' : ''}">${esc(msg || 'No check-in is open right now. Ask your instructor to let you check in for a class.')}</p>
        <label class="field"><span class="lbl">Class</span><select name="subject" required>${subs.map(s => `<option value="${esc(s.code)}">${esc(s.code)} - ${esc(s.name)}${hasDay(s, wd) ? ' (today)' : ''}</option>`).join('')}</select></label>
        <label class="field"><span class="lbl">Date</span><input type="text" value="${esc(fmtDate(today, true))}" readonly></label>
        <label class="field"><span class="lbl">Note (optional)</span><input type="text" name="note" maxlength="120" placeholder="Example: I was late, my phone had no signal."></label>
        <div class="actions"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Send request</button></div>
      </form>`);
      return;
    }
    openModal(`${modalHead('Request check-in')}
      <form data-form="checkinReq" class="stack">
        <p class="${msg ? '' : 'muted'}" style="${msg ? 'color:var(--a)' : ''}">${esc(msg || 'No check-in is open. Ask your instructor to check you in.')}</p>
        <select name="subject" aria-label="Class" required>${subs.map(s => `<option value="${esc(s.code)}">${esc(s.code)} - ${esc(s.name)}${hasDay(s, wd) ? ' (today)' : ''}</option>`).join('')}</select>
        <input type="text" name="note" maxlength="120" aria-label="Note" placeholder="Note (optional)">
        <button class="btn primary" type="submit">Send request</button>
      </form>`);
  }
  function openCheckin(prefill, msg) {
    if (!me) { toast('Pick your name first.'); return; }
    if (!activeSessions().length) { openCheckinRequest(msg); return; }
    const fmtCode = v => { const d = String(v || '').replace(/\D/g, '').slice(0, 6); return d.length > 3 ? d.slice(0, 3) + ' ' + d.slice(3) : d; };
    const ghostFor = v => `<span style="color:transparent">${esc(v)}</span>${'000 000'.slice(v.length)}`;
    const initVal = fmtCode(prefill || '');
    if (isSimple()) {
      openModal(`${modalHead('Check in to class')}
      <form data-form="checkin" class="stack">
        <label class="field"><span class="lbl">6-digit code (shown by your instructor) or scan QR</span>
          <div class="code-wrap sv-code"><span class="code-inner"><span class="code-ghost" aria-hidden="true">${ghostFor(initVal)}</span><input type="text" name="code" inputmode="numeric" autocomplete="off" maxlength="7" value="${esc(initVal)}" required></span><button type="button" class="scan-ic" data-act="scan" aria-label="Scan QR code">${ic('scanqr')}</button></div>
        </label>
        <p id="ciMsg" class="muted" role="alert"></p>
        <button class="btn primary sv-submit" type="submit">Check in</button>
      </form>`);
    } else
      openModal(`${modalHead('Check in to class')}
      <form data-form="checkin" class="stack">
        <label class="field"><span class="lbl">6-digit class code (shown by your instructor)</span>
          <div class="code-wrap"><span class="code-inner"><span class="code-ghost" aria-hidden="true">${ghostFor(initVal)}</span><input type="text" name="code" inputmode="numeric" autocomplete="off" maxlength="7" value="${esc(initVal)}" required></span></div>
        </label>
        <p id="ciMsg" class="muted" role="alert">You can also scan the QR code on the board.</p>
        <div class="actions"><button type="button" class="btn" data-act="scan">${ic('camera')} Scan QR</button><button class="btn primary" type="submit">Check in</button></div>
      </form>`);
    const ci = document.querySelector('.code-wrap input'), cg = document.querySelector('.code-ghost');
    if (ci && cg) ci.addEventListener('input', () => { ci.value = fmtCode(ci.value); cg.innerHTML = ghostFor(ci.value); });
  }
  function doCheckIn(raw) {
    const code = String(raw || '').replace(/\D/g, '');
    if (code.length !== 6) return { ok: false, msg: 'Please enter all 6 digits.' };
    const sess = activeSessions().find(s => s.code === code);
    if (!sess) return { ok: false, msg: 'That code is not valid or has already closed. Ask your instructor.' };
    const k = key(sess.subject, sess.date);
    const rec = S.records[k] || (S.records[k] = {});
    const prev = rec[me];
    if (prev && prev.s && prev.s !== 'A') return { ok: false, msg: `You are already marked ${STATUS[prev.s].label} for ${sess.subject}.` };
    const mins = (Date.now() - sess.startedAt) / 60000;
    const s = mins > S.settings.lateMin ? 'L' : 'P';
    const t = new Date();
    rec[me] = { s, n: `Self check-in ${t.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}` };
    save();
    return { ok: true, s, sess };
  }
  function showCheckInResult(res, code) {
    if (res.ok) {
      closeModal(); render();
    } else {
      openCheckin(code, res.msg); const m = $('#ciMsg'); if (m) { m.textContent = res.msg; m.style.color = 'var(--a)'; }
    }
  }
  async function openScan() {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
      toast('This browser cannot scan here. Use your phone camera app on the QR, or type the code.'); return;
    }
    openModal(`${modalHead('Scan the QR code')}<video id="scanVid" playsinline muted></video>
      <p id="scanMsg" class="muted">Point your camera at the QR code on the board.</p>
      <div class="actions"><button class="btn" data-act="closeModal">Cancel</button></div>`);
    let stream = null; let stop = false;
    modalClean = () => { stop = true; if (stream) stream.getTracks().forEach(t => t.stop()); };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const v = $('#scanVid'); if (!v) { modalClean(); return; }
      v.srcObject = stream; await v.play();
      const det = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
      const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
      const loop = async () => {
        if (stop) return;
        try {
          let vals = [];
          if (det) vals = (await det.detect(v)).map(c => c.rawValue);
          else if (window.jsQR && v.videoWidth) {
            const w = Math.min(640, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth);
            cv.width = w; cv.height = h; cx.drawImage(v, 0, 0, w, h);
            const r = window.jsQR(cx.getImageData(0, 0, w, h).data, w, h); if (r) vals = [r.data];
          }
          for (const raw of vals) {
            const m = /[?&]code=(\d{6})/.exec(raw) || /^(\d{6})$/.exec(raw);
            if (m) { closeModal(); showCheckInResult(doCheckIn(m[1]), m[1]); return; }
          }
        } catch (e) { /* keep trying */ }
        setTimeout(loop, 250);
      };
      loop();
    } catch (e) {
      const msg = $('#scanMsg'); if (msg) msg.textContent = 'Could not open the camera. You can type the code instead.';
    }
  }

  /* =====================================================================
     INSTRUCTOR VIEWS
     ===================================================================== */
  function riskList() {
    const out = [];
    S.students.forEach(st => S.subjects.forEach(sub => {
      const a = stats(st.id, [sub.code]).A; const l = levelOf(a);
      if (l !== 'ok') out.push({ st, sub, a, l });
    }));
    out.sort((x, y) => RANK[y.l] - RANK[x.l] || y.a - x.a || x.st.name.localeCompare(y.st.name));
    return out;
  }
  function overallRate() {
    let p = 0, den = 0;
    for (const k in S.records) for (const sid in S.records[k]) {
      const s = S.records[k][sid].s; if (!s || !student(sid)) continue;
      if (s === 'P' || s === 'L') { p++; den++; } else if (s === 'A') den++;
    }
    return den ? Math.round(p / den * 100) : 100;
  }

  function viewOverview() {
    const now = new Date(); const today = todayStr();
    const todays = entriesOn(now.getDay());
    const risk = riskList();
    const crit = risk.filter(r => r.l === 'crit').length;
    return `<section class="page">
      <div class="banner"><div><h1>Overview</h1><p>${esc(fmtDate(today, true))} - BSIT 2B - ${plural(S.students.length, 'student')}</p></div>
        <button class="btn gold" data-act="openSheet" data-code="${esc((todays[0] || S.subjects[0] || {}).code || '')}">${ic('check')} Take attendance</button></div>
      <div class="stats s4">
        <div class="stat"><span class="num">${todays.length}</span><span class="cap">Classes today</span></div>
        <div class="stat"><span class="num">${overallRate()}%</span><span class="cap">Attendance</span></div>
        <div class="stat warn"><span class="num">${risk.length - crit}</span><span class="cap">Warnings</span></div>
        <div class="stat crit"><span class="num">${crit}</span><span class="cap">FDA risk</span></div>
      </div>
      <div class="card flush"><div class="card-title"><h2>Today's classes</h2></div>
        ${todays.length ? todays.map(s => {
      const rec = S.records[key(s.code, today)]; const marked = rec ? Object.values(rec).filter(x => x.s).length : 0;
      return `<div class="class-item"><div class="class-time">${fmtTime(s.start)}<small>to ${fmtTime(s.end)}</small></div>
            <div class="class-body"><strong>${esc(s.code)} - ${esc(s.name)}</strong><small>${esc(s.room)} - ${marked}/${S.students.length} marked</small></div>
            <button class="btn primary small" data-act="openSheet" data-code="${esc(s.code)}">Take attendance</button></div>`;
    }).join('') : `<div class="empty">${ic('party')}<p>No classes scheduled today.</p><button class="btn" data-act="openSheet" data-code="${esc(S.subjects[0] ? S.subjects[0].code : '')}">Open attendance sheet anyway</button></div>`}
      </div>
      <div class="card flush"><div class="card-title"><h2>Students near the absence limit</h2></div>
        ${risk.length ? risk.slice(0, 12).map(r => `<div class="list-row"><div><strong>${esc(r.st.name)}</strong><small class="sub">${esc(r.sub.code)} - <span class="abs-${levelOf(r.a)}">${plural(r.a, 'absence')}</span></small></div></div>`).join('')
        + (risk.length > 12 ? `<div class="list-row"><small>+ ${risk.length - 12} more. See Reports for the full list.</small></div>` : '')
        : '<div class="empty"><p>Nobody is near the limit. Great!</p></div>'}
      </div></section>`;
  }

  function sheetGate(code, date) {
    const today = todayStr(), sb = subject(code);
    if (!sb || date < today) return null;
    const wd = parse(date).getDay(), mine = slotsOf(sb).filter(x => x.d === wd).map(x => toMin(x.start)).sort((a, b) => a - b);
    if (!mine.length) return `${code} has no class on ${DOW[wd]}.`;
    if (date > today) return `Attendance opens when ${code} starts on ${fmtDate(date)}.`;
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes() < mine[0] ? `Attendance opens when ${code} starts at ${fmtTime(String(Math.floor(mine[0] / 60)).padStart(2, '0') + ':' + String(mine[0] % 60).padStart(2, '0'))}.` : null;
  }
  function viewSheet() {
    if (!S.subjects.length) return '<section class="page"><div class="card empty"><p>No subjects yet. Add one in the Class tab.</p></div></section>';
    const today = todayStr();
    const wd0 = parse(ui.date).getDay(), dayList = S.subjects.filter(x => hasDay(x, wd0));
    if (!dayList.length && !ui.all) return `<section class="page">
      <div class="page-head"><div><h1>Attendance</h1><p>Tap a status for each student. It saves right away.</p></div></div>
      <div class="card no-print"><div class="filters"><label class="field"><span class="lbl">Date</span><input type="date" data-ui="date" value="${ui.date}" max="${today}"></label></div></div>
      <div class="card empty">${ic('party')}<p>No classes on ${esc(fmtDate(ui.date))}.</p><button class="btn" data-act="showAllSubj">Show all subjects anyway</button></div></section>`;
    const sub = subject(ui.subj);
    const sess = sessionFor(ui.subj, ui.date);
    const scheduled = hasDay(sub, parse(ui.date).getDay());
    const isPast = ui.date < today;
    const gate = sheetGate(ui.subj, ui.date);
    const locked = isPast || !!gate || !!(S.saved && S.saved[key(ui.subj, ui.date)] && !ui.editing);
    return `<section class="page">
      <div class="page-head"><div><h1>Attendance</h1><p>Tap a status for each student. It saves right away.</p></div></div>
      <div class="card no-print"><div class="filters">
        <label class="field wide"><span class="lbl">Subject</span><select data-ui="subj">${(ui.all ? S.subjects : S.subjects.filter(x => x.code === ui.subj || hasDay(x, wd0))).map(s => `<option value="${esc(s.code)}" ${s.code === ui.subj ? 'selected' : ''}>${esc(s.code)} - ${esc(s.name)}</option>`).join('')}</select></label>
        <label class="field"><span class="lbl">Date</span><input type="date" data-ui="date" value="${ui.date}" max="${today}"></label>
        <div class="meta" style="gap:2px;justify-content:flex-end;margin-left:auto;text-align:right"><small>${esc(schedText(sub))}</small><small>${esc(sub.room)} - ${esc(sub.instructor)}</small></div>
      </div>
      ${gate ? `<div class="notice info" style="margin-top:10px">${ic('alert')}<div>${esc(gate)}</div></div>` : !scheduled ? `<div class="notice info" style="margin-top:10px">${ic('alert')}<div>${esc(sub.code)} does not usually meet on ${esc(DOW[parse(ui.date).getDay()])}. You can still take attendance.</div></div>` : ''}
      </div>
      ${sess ? sessionPanel(sess) : ''}
      <div class="card">
        <div class="toolbar no-print">
          <div class="search">${ic('search')}<input type="search" id="q" placeholder="Search name or ID" value="${esc(ui.q)}" aria-label="Search students"></div>
          <select data-ui="sort" aria-label="Sort students">
            <option value="name" ${ui.sort === 'name' ? 'selected' : ''}>Sort: Name</option>
            <option value="id" ${ui.sort === 'id' ? 'selected' : ''}>Sort: ID number</option>
            <option value="status" ${ui.sort === 'status' ? 'selected' : ''}>Sort: Status</option>
            <option value="risk" ${ui.sort === 'risk' ? 'selected' : ''}>Sort: Most absences</option>
          </select>
          <button class="btn" data-act="markAll" ${locked ? 'disabled' : ''}>${ic('check')} Mark all present</button>
          ${ui.date === today && !sess && !locked ? `<button class="btn gold" data-act="startSession">${ic('qr')} Start QR check-in</button>` : ''}
        </div>
        <div class="hint no-print">Tip: click a student's row, then press P, L, A or E. Arrow keys move up and down.</div>
        <div class="sumbar" id="sumBar"></div>
        <div class="roster${locked ? ' locked' : ''}" id="roster"></div>
        <div class="row-flex no-print" id="finishRow" style="margin-top:12px${locked && !isPast && !gate ? '' : (ui.attDirty && !locked ? '' : ';display:none')}"><span class="spacer"></span>${locked && !isPast && !gate ? `<button class="btn" data-act="editSheet">${ic('edit')} Edit</button>` : `<button class="btn primary" data-act="finish">Finish &amp; save</button>`}</div>
      </div></section>`;
  }

  function checkinUrl(code) {
    let base = location.href.split('#')[0].split('?')[0];
    if (sync.on && sync.lan.length && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) base = sync.lan[0] + location.pathname;
    return `${base}?code=${code}`;
  }
  function qrSvg(text) {
    try {
      const q = window.qrcode(0, 'H'); q.addData(text); q.make();
      const n = q.getModuleCount(), Q = 4, T = n + Q * 2, mid = T / 2;
      const m = 1, ar = 0.596;
      let cw = Math.round(n * 0.27) + 2 * m; if ((n - cw) % 2) cw++;
      const lw = cw - 2 * m, lh = lw * ar;
      let ch = Math.ceil(lh) + 2 * m; if ((n - ch) % 2) ch++;
      const c0 = (n - cw) / 2, r0 = (n - ch) / 2;
      const lx = mid - lw / 2, ly = mid - lh / 2;
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (c >= c0 && c < c0 + cw && r >= r0 && r < r0 + ch) continue;
        if ((r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7)) continue;
        if (q.isDark(r, c)) d += `<rect x="${c + Q}" y="${r + Q}" width="1" height="1"/>`;
      }
      const eye = (x, y) => `<rect x="${x + Q}" y="${y + Q}" width="7" height="7" rx="0" fill="#000"/><rect x="${x + Q + 1}" y="${y + Q + 1}" width="5" height="5" rx="0" fill="#fff"/><rect x="${x + Q + 2}" y="${y + Q + 2}" width="3" height="3" rx="0" fill="#000"/>`;
      const eyes = eye(0, 0) + eye(n - 7, 0) + eye(0, n - 7);
      return `<svg viewBox="${Q - 1} ${Q - 1} ${n + 2} ${n + 2}" shape-rendering="crispEdges"><rect x="0" y="0" width="${T}" height="${T}" fill="#fff"/><g fill="#000">${d}</g>${eyes}`
        + `<image href="sti-logo.png" x="${lx}" y="${ly}" width="${lw}" height="${lh}" preserveAspectRatio="xMidYMid meet" shape-rendering="geometricPrecision"/></svg>`;
    } catch (e) { return '<p class="muted">QR unavailable</p>'; }
  }
  function sessionPanel(sess) {
    return `<div class="card session no-print">
      <div class="qr">${qrSvg(/^https?:$/.test(location.protocol) ? checkinUrl(sess.code) : sess.code)}</div>
      <div class="stack">
        <div class="code" aria-label="Class code">${sess.code.slice(0, 3)} ${sess.code.slice(3)}</div>
        <div>Closes in <span class="countdown" data-expires="${sess.expiresAt}"></span></div>
        <div class="row-flex"><button class="btn small" data-act="extend">+5 min</button><button class="btn small danger" data-act="endSession">Close check-in</button></div>
      </div></div>`;
  }

  function renderRoster() {
    const box = $('#roster'); if (!box) return;
    const rec = S.records[key(ui.subj, ui.date)] || {};
    const abs = {}; S.students.forEach(s => { abs[s.id] = stats(s.id, [ui.subj]).A; });
    const mark = id => (rec[id] || {}).s;
    const cnt = { P: 0, L: 0, A: 0, E: 0, none: 0 };
    S.students.forEach(s => { const m = mark(s.id); if (m) cnt[m]++; else cnt.none++; });
    const total = S.students.length; const done = total - cnt.none;
    const riskN = S.students.filter(s => levelOf(abs[s.id]) !== 'ok').length;
    const filters = [['all', 'All', total], ['unmarked', 'Not marked', cnt.none], ['absent', 'Absent', cnt.A], ['risk', 'At risk', riskN]];
    const seg = (n, c) => n && total ? `<i style="width:${(n / total * 100).toFixed(2)}%;background:${c}"></i>` : '';
    $('#sumBar').innerHTML = `<div class="progress"><div class="bar">${seg(cnt.P, 'var(--p)')}${seg(cnt.L, 'var(--l-s)')}${seg(cnt.A, 'var(--a)')}${seg(cnt.E, 'var(--e)')}</div><small>${done}/${total} marked - <span style="color:var(--p);font-weight:600">${cnt.P} P</span> - <span style="color:var(--l-s);font-weight:600">${cnt.L} L</span> - <span style="color:var(--a);font-weight:600">${cnt.A} A</span> - <span style="color:var(--e);font-weight:600">${cnt.E} E</span></small></div>
      <div class="chips" role="group" aria-label="Filter students">${filters.map(([k, l, n]) => `<button class="chip" data-act="rf" data-f="${k}" aria-pressed="${ui.rf === k}">${l} <b>${n}</b></button>`).join('')}</div>`;
    const q = ui.q.trim().toLowerCase();
    const list = S.students.filter(s => (!q || s.name.toLowerCase().includes(q) || s.id.includes(q)) &&
      (ui.rf === 'all' || (ui.rf === 'unmarked' && !mark(s.id)) || (ui.rf === 'absent' && mark(s.id) === 'A') || (ui.rf === 'risk' && levelOf(abs[s.id]) !== 'ok')));
    const ord = { undefined: 0, A: 1, L: 2, E: 3, P: 4 };
    list.sort((a, b) => {
      if (ui.sort === 'id') return a.id.localeCompare(b.id);
      if (ui.sort === 'status') return (ord[mark(a.id)] - ord[mark(b.id)]) || a.name.localeCompare(b.name);
      if (ui.sort === 'risk') return (abs[b.id] - abs[a.id]) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
    box.innerHTML = list.length ? list.map(s => {
      const m = rec[s.id] || {}; const l = levelOf(abs[s.id]);
      return `<div class="roster-row" tabindex="0" data-sid="${esc(s.id)}">
        <div class="who"><div class="nm">${esc(s.name)}</div><div class="sid"><span>${esc(s.id)}</span><span class="abs-${l}">${plural(abs[s.id], 'absence')}</span></div></div>
        <div class="controls"><div class="seg" role="group" aria-label="Status for ${esc(s.name)}">
          ${['P', 'L', 'A', 'E'].map(k => `<button class="${STATUS[k].cls}" tabindex="-1" data-act="mark" data-sid="${esc(s.id)}" data-st="${k}" aria-pressed="${m.s === k}" aria-label="${STATUS[k].label}"><span class="full">${STATUS[k].label}</span><span class="short">${k}</span></button>`).join('')}
        </div><button class="note-btn ${m.n ? 'has' : ''}" tabindex="-1" data-act="note" data-sid="${esc(s.id)}" aria-label="Notes for ${esc(s.name)}" title="${esc(m.n || 'Add a note')}">${ic('note')}</button></div>
      </div>`;
    }).join('') : '<div class="empty"><p>No students to show.</p></div>';
  }

  function setMark(code, date, sid, st) {
    const k = key(code, date); const rec = S.records[k] || (S.records[k] = {});
    const cur = rec[sid];
    if (cur && cur.s === st) { delete cur.s; if (!cur.n) delete rec[sid]; }
    else rec[sid] = Object.assign({}, cur, { s: st });
    if (!Object.keys(rec).length) delete S.records[k];
    save();
  }

  function viewRequests() {
    const pend = S.excuses.filter(x => x.status === 'pending').sort((a, b) => a.createdAt - b.createdAt);
    const done = S.excuses.filter(x => x.status !== 'pending').sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
    const row = (x, actions) => { const st = student(x.sid); return `<div class="list-row"><div><strong>${esc(st ? st.name : x.sid)} <span class="badge ${x.kind === 'checkin' ? 'info' : 'e'}">${x.kind === 'checkin' ? 'Check-in' : 'Excuse'}</span></strong><small class="sub">${esc(x.subject)} - ${esc(fmtDate(x.date))}${x.hasDoc ? ' - Will submit document' : ''}</small><small class="sub">"${esc(x.reason)}"</small></div>${actions}</div>`; };
    return `<section class="page"><div class="page-head"><div><h1>Requests</h1><p>Check-in requests mark the student Present when approved. Excuse requests mark them Excused.</p></div></div>
      <div class="card flush"><div class="card-title"><h2>Waiting for you (${pend.length})</h2></div>
        ${pend.length ? pend.map(x => row(x, `<div class="row-flex actions"><button class="btn small primary" data-act="approve" data-id="${x.id}">Approve</button><button class="btn small" data-act="decline" data-id="${x.id}">Decline</button></div>`)).join('') : '<div class="empty"><p>No pending requests.</p></div>'}</div>
      <div class="card flush"><div class="card-title"><h2>Recent decisions</h2></div>
        ${done.length ? done.map(x => row(x, `<span class="badge ${x.status === 'approved' ? 'p' : 'a'}">${x.status === 'approved' ? 'Approved' : 'Declined'}</span>`)).join('') : '<div class="empty"><p>Nothing yet.</p></div>'}</div></section>`;
  }

  /* ---- reports ---- */
  const REPORT_TYPES = [['daily', 'Daily (one date)'], ['weekly', 'Weekly (week of date)'], ['prelim', 'Prelim'], ['midterm', 'Midterm'], ['prefinal', 'Pre Finals'], ['finals', 'Finals'], ['term', 'Whole term']];
  const semStart = sem => (sem === '2nd' ? (S.settings.sem2Start || ymd(addDays(parse(S.settings.termStart), 140))) : S.settings.termStart);
  function reportRange() {
    const t = ui.repType; const ts = parse(semStart(ui.repSem)); const w = S.settings.periodWeeks * 7;
    if (t === 'daily') return { from: ui.repDate, to: ui.repDate };
    if (t === 'weekly') { const d = parse(ui.repDate); const mon = addDays(d, -((d.getDay() + 6) % 7)); return { from: ymd(mon), to: ymd(addDays(mon, 6)) }; }
    if (t === 'prelim') return { from: ymd(ts), to: ymd(addDays(ts, w - 1)) };
    if (t === 'midterm') return { from: ymd(addDays(ts, w)), to: ymd(addDays(ts, 2 * w - 1)) };
    if (t === 'prefinal') return { from: ymd(addDays(ts, 2 * w)), to: ymd(addDays(ts, 3 * w - 1)) };
    if (t === 'finals') return { from: ymd(addDays(ts, 3 * w)), to: ymd(addDays(ts, 4 * w - 1)) };
    return { from: ymd(ts), to: ymd(addDays(ts, 4 * w - 1)) };
  }
  function buildReport() {
    const { from, to } = reportRange();
    const codes = ui.repSubj === 'all' ? S.subjects.map(s => s.code) : [ui.repSubj];
    const rows = S.students.slice().sort((a, b) => a.name.localeCompare(b.name)).map(st => {
      const x = stats(st.id, codes, from, to);
      const maxAbs = Math.max.apply(null, codes.map(c => stats(st.id, [c]).A).concat([0]));
      return { st, x, level: levelOf(maxAbs), maxAbs };
    });
    return { from, to, rows, codes };
  }
  function reportTitle(r) {
    const t = REPORT_TYPES.find(x => x[0] === ui.repType)[1].replace(/ \(.*\)/, '');
    const sm = (ui.repType === 'daily' || ui.repType === 'weekly') ? '' : ` - ${ui.repSem} Term`;
    return `BSIT 2B${sm} - ${ui.repSubj === 'all' ? 'All subjects' : ui.repSubj} - ${t} (${r.from === r.to ? fmtDate(r.from, true) : fmtDate(r.from, true) + ' to ' + fmtDate(r.to, true)})`;
  }
  const SORT_VAL = { id: r => r.st.id, name: r => r.st.name.toLowerCase(), P: r => r.x.P, L: r => r.x.L, A: r => r.x.A, E: r => r.x.E, pct: r => (r.x.total ? r.x.pct : -1), level: r => RANK[r.level] * 100 + r.maxAbs };
  function sortRows(rows) {
    const k = ui.repSortK; if (!k) return rows;
    const f = SORT_VAL[k], d = ui.repSortDir;
    return rows.slice().sort((p, q) => { const a = f(p), b = f(q); return (a < b ? -1 : a > b ? 1 : p.st.name.localeCompare(q.st.name)) * d; });
  }
  function viewReports() {
    const r = buildReport();
    const bad = r.rows.filter(x => x.level !== 'ok').length;
    return `<section class="page">
      <div class="page-head no-print"><div><h1>Reports</h1><p>Summaries you can export or print.</p></div></div>
      <div class="card no-print"><div class="grid cols-4">
        <label class="field"><span class="lbl">School year &amp; term</span><select data-ui="repSem"><option value="1st" ${ui.repSem === '1st' ? 'selected' : ''}>1st Term</option><option value="2nd" ${ui.repSem === '2nd' ? 'selected' : ''}>2nd Term</option></select></label>
        <label class="field"><span class="lbl">Subject</span><select data-ui="repSubj"><option value="all">All subjects</option>${S.subjects.map(s => `<option value="${esc(s.code)}" ${ui.repSubj === s.code ? 'selected' : ''}>${esc(s.code)}</option>`).join('')}</select></label>
        <label class="field"><span class="lbl">Report</span><select data-ui="repType">${REPORT_TYPES.map(([k, l]) => `<option value="${k}" ${ui.repType === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        ${ui.repType === 'daily' || ui.repType === 'weekly' ? `<label class="field"><span class="lbl">Date</span><input type="date" data-ui="repDate" value="${ui.repDate}"></label>` : ''}
        <div class="row-flex" style="align-items:flex-end"><button class="btn" data-act="exportCsv">${ic('download')} CSV</button><button class="btn" data-act="print">${ic('print')} Print</button></div>
      </div></div>
      <div class="card">
        <h2 class="print-only" style="margin-bottom:6px">STI College Baliuag - Attendance Summary</h2>
        <div class="card-title"><div><h2>${esc(reportTitle(r))}</h2><small>${bad} student${bad === 1 ? '' : 's'} with a warning or FDA risk (based on whole-term absences)</small></div></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th class="sortable" data-act="repSort" data-k="id" tabindex="0" role="button" aria-sort="${ui.repSortK === 'id' ? (ui.repSortDir > 0 ? 'ascending' : 'descending') : 'none'}">Student ID</th><th class="sortable" data-act="repSort" data-k="name" tabindex="0" role="button" aria-sort="${ui.repSortK === 'name' ? (ui.repSortDir > 0 ? 'ascending' : 'descending') : 'none'}">Name</th><th class="sortable num" data-act="repSort" data-k="P" tabindex="0" role="button" aria-sort="${ui.repSortK === 'P' ? (ui.repSortDir > 0 ? 'ascending' : 'descending') : 'none'}">Present</th><th class="sortable num" data-act="repSort" data-k="L" tabindex="0" role="button" aria-sort="${ui.repSortK === 'L' ? (ui.repSortDir > 0 ? 'ascending' : 'descending') : 'none'}">Late</th><th class="sortable num" data-act="repSort" data-k="A" tabindex="0" role="button" aria-sort="${ui.repSortK === 'A' ? (ui.repSortDir > 0 ? 'ascending' : 'descending') : 'none'}">Absent</th><th class="sortable num" data-act="repSort" data-k="E" tabindex="0" role="button" aria-sort="${ui.repSortK === 'E' ? (ui.repSortDir > 0 ? 'ascending' : 'descending') : 'none'}">Excused</th><th class="sortable num" data-act="repSort" data-k="pct" tabindex="0" role="button" aria-sort="${ui.repSortK === 'pct' ? (ui.repSortDir > 0 ? 'ascending' : 'descending') : 'none'}">Attendance</th><th class="sortable" data-act="repSort" data-k="level" tabindex="0" role="button" aria-sort="${ui.repSortK === 'level' ? (ui.repSortDir > 0 ? 'ascending' : 'descending') : 'none'}">Standing</th></tr></thead>
        <tbody>${sortRows(r.rows).map(({ st, x, level, maxAbs }) => `<tr class="${level === 'ok' ? '' : level}"><td>${esc(st.id)}</td><td>${esc(st.name)}</td><td class="num">${x.P}</td><td class="num">${x.L}</td><td class="num">${x.A}</td><td class="num">${x.E}</td><td class="num">${x.total ? x.pct + '%' : '-'}</td><td>${level === 'ok' ? `<span class="abs-ok stt"><b>Good</b><i>${maxAbs} abs</i></span>` : `<span class="abs-${level} stt"><b>${LEVEL_LABEL[level]}</b><i>${maxAbs} abs</i></span>`}</td></tr>`).join('')}</tbody></table></div>
        <p class="print-only" style="margin-top:10px;font-size:.8rem">Attendance % = (Present + Late) / (Present + Late + Absent). Excused absences are not counted against the student. FDA limit: ${S.settings.maxAbs} absences per subject.</p>
      </div></section>`;
  }
  function exportCsv() {
    const r = buildReport();
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [[reportTitle(r)].map(q).join(','), ['Student ID', 'Name', 'Present', 'Late', 'Absent', 'Excused', 'Attendance %', 'Standing'].map(q).join(',')];
    sortRows(r.rows).forEach(({ st, x, level }) => lines.push([st.id, st.name, x.P, x.L, x.A, x.E, x.total ? x.pct : '', LEVEL_LABEL[level]].map(q).join(',')));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `AttendXPress_BSIT2B_${ui.repSubj}_${ui.repType}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('CSV downloaded.', 'ok');
  }

  /* ---- class management ---- */
  function viewClass() {
    return `<section class="page"><div class="page-head"><div><h1>Class</h1><p>BSIT 2B - ${plural(S.students.length, 'student')} - ${plural(S.subjects.length, 'subject')}</p></div></div>
      <div class="card flush"><div class="card-title"><h2>Subjects</h2><button class="btn small primary" data-act="addSubject">${ic('plus')} Add subject</button></div>
        ${S.subjects.map(s => `<div class="list-row"><div class="row-flex" style="flex-wrap:nowrap"><span class="dot" style="background:${esc(s.color || '#0057B8')}"></span><div><strong>${esc(s.code)} - ${esc(s.name)}</strong><br><small>${esc(schedText(s))} - ${esc(s.room)} - ${esc(s.instructor)}</small></div></div>
          <div class="row-flex" style="flex-wrap:nowrap"><button class="icon-btn" data-act="editSubject" data-code="${esc(s.code)}" aria-label="Edit ${esc(s.code)}">${ic('edit')}</button><button class="icon-btn" data-act="delSubject" data-code="${esc(s.code)}" aria-label="Delete ${esc(s.code)}">${ic('trash')}</button></div></div>`).join('') || '<div class="empty"><p>No subjects.</p></div>'}
      </div>
      <div class="card flush"><div class="card-title"><h2>Add a student</h2><button class="btn small primary" type="submit" form="addStudentForm">${ic('plus')} Add student</button></div>
        <form id="addStudentForm" data-form="addStudent" class="add-form">
          <label class="field"><span class="lbl">Student ID</span><input type="text" name="id" required placeholder="02000123456" pattern="[0-9A-Za-z\\-]{4,20}"></label>
          <label class="field"><span class="lbl">Name (Last, First M.)</span><input type="text" name="name" required placeholder="Miranda, Yuan Ezekiel A."></label>
        </form></div>
      <div class="card flush"><div class="card-title"><h2>Students</h2></div>
        ${S.students.slice().sort((a, b) => a.name.localeCompare(b.name)).map(s => `<div class="list-row"><div class="who"><strong>${esc(s.name)}</strong><br><small>${esc(s.id)}</small></div>
          <button class="icon-btn" data-act="delStudent" data-sid="${esc(s.id)}" aria-label="Remove ${esc(s.name)}">${ic('trash')}</button></div>`).join('') || '<div class="empty"><p>No students yet.</p></div>'}
      </div></section>`;
  }

  const slotRow = x => `<div class="slot-row"><select name="sd" aria-label="Day">${[1, 2, 3, 4, 5, 6, 0].map(d => `<option value="${d}" ${d === x.d ? 'selected' : ''}>${DOW[d]}</option>`).join('')}</select><input type="time" name="ss" required value="${x.start}" aria-label="Start"><input type="time" name="se" required value="${x.end}" aria-label="End"><button type="button" class="icon-btn" data-act="delSlot" aria-label="Remove time">${ic('x')}</button></div>`;
  function subjectForm(s) {
    const edit = !!s; s = s || { code: '', name: '', instructor: '', room: '', slots: [{ d: 1, start: '08:00', end: '10:00' }] };
    openModal(`${modalHead(edit ? 'Edit subject' : 'Add subject')}
      <form data-form="subject" class="stack"><input type="hidden" name="orig" value="${esc(edit ? s.code : '')}">
        <label class="field"><span class="lbl">Course code</span><input type="text" name="code" required value="${esc(s.code)}" ${edit ? 'readonly' : ''}></label>
        <label class="field"><span class="lbl">Subject name</span><input type="text" name="name" required value="${esc(s.name)}"></label>
        <div class="grid cols-2"><label class="field"><span class="lbl">Instructor</span><input type="text" name="instructor" value="${esc(s.instructor)}"></label>
        <label class="field"><span class="lbl">Room</span><input type="text" name="room" value="${esc(s.room)}"></label></div>
        <div class="field"><span class="lbl">Schedule</span><div class="slots" id="slots">${slotsOf(s).slice().sort((a, b) => a.d - b.d || a.start.localeCompare(b.start)).map(slotRow).join('')}</div>
        <button type="button" class="btn small slot-add" data-act="addSlot">+ Add another time</button></div>
        <div class="actions"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save</button></div>
      </form>`);
  }

  function openSettings() {
    const s = S.settings;
    openModal(`${modalHead('Settings')}
      <form data-form="settings" class="stack">
        <label class="field"><span class="lbl">Term label (shown in the header)</span><input type="text" name="term" value="${esc(s.term)}" required></label>
        <div class="grid cols-2">
          <label class="field"><span class="lbl">Max absences (FDA limit)</span><input type="number" name="maxAbs" min="1" max="20" value="${s.maxAbs}" required></label>
          <label class="field"><span class="lbl">Late after (minutes)</span><input type="number" name="lateMin" min="0" max="120" value="${s.lateMin}" required></label>
          <label class="field"><span class="lbl">QR check-in lasts (minutes)</span><input type="number" name="sessionMin" min="1" max="120" value="${s.sessionMin}" required></label>
          <label class="field"><span class="lbl">Weeks per grading period</span><input type="number" name="periodWeeks" min="1" max="10" value="${s.periodWeeks}" required></label>
        </div>
        <label class="field"><span class="lbl">1st term start date</span><input type="date" name="termStart" value="${s.termStart}" required></label>
        <label class="field"><span class="lbl">2nd term start date</span><input type="date" name="sem2Start" value="${semStart('2nd')}" required></label>
        <label class="row-flex"><input type="checkbox" name="dark" ${s.dark ? 'checked' : ''}> <span>Dark mode</span></label>
        ${isSimple() ? '<button type="button" class="btn small" data-act="role" data-role="instructor" data-simple-off="1">Switch to instructor view</button>' : ''}
        <div class="row-flex">${role === 'student' && me ? '<button type="button" class="btn small" data-act="switchStudent">Not you? Switch student</button>' : ''}<button type="button" class="btn small danger" data-act="resetData">Reset demo data</button></div>
        <div class="actions"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save</button></div>
      </form>`);
  }

  /* =====================================================================
     Events
     ===================================================================== */
  const actions = {
    closeModal: closeModal,
    ackDecisions: () => { unseenDecisions().forEach(x => { x.seen = true; }); save(); render(); },
    addSlot: () => {
      const box = $('#slots'); if (!box) return; const rows = $$('.slot-row', box), l = rows[rows.length - 1];
      const d = l ? +l.querySelector('[name=sd]').value : 1, e = l ? l.querySelector('[name=se]').value : '08:00';
      const m = Math.min(toMin(e) + 120, 23 * 60 + 59), pad2 = n => String(n).padStart(2, '0');
      box.insertAdjacentHTML('beforeend', slotRow({ d, start: e, end: `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}` }));
    },
    delSlot: el => { const box = $('#slots'); if (box && $$('.slot-row', box).length > 1) el.closest('.slot-row').remove(); else toast('A subject needs at least one time.', 'err'); },
    deckReset: () => { const d = $('#deck'); if (!d) return; deckIdx = +d.dataset.cur || 0; deckPause = Date.now() + 30000; deckLayout(); },
    simpleView: () => { lsSet('localStorage', 'attendxpress.simple', '1'); render(); window.scrollTo(0, 0); },
    fullView: () => { lsSet('localStorage', 'attendxpress.simple', '0'); render(); window.scrollTo(0, 0); toast('Full view on. Tap Simplified to go back.'); },
    subjOpen: el => { ui.openSubj = ui.openSubj === el.dataset.code ? null : el.dataset.code; render(); window.scrollTo(0, 0); },
    repSort: el => {
      const k = el.dataset.k, first = (k === 'id' || k === 'name') ? 1 : -1;
      if (ui.repSortK !== k) { ui.repSortK = k; ui.repSortDir = first; }
      else if (ui.repSortDir === first) ui.repSortDir = -first;
      else { ui.repSortK = null; ui.repSortDir = 1; }
      render();
    },
    rf: el => { ui.rf = el.dataset.f; renderRoster(); },
    nav: el => { ui.view = el.dataset.view; render(); window.scrollTo(0, 0); },
    role: el => {
      if (!$('#modal').hidden) closeModal();
      role = el.dataset.role; lsSet('sessionStorage', 'axp.role', role); lsSet('localStorage', 'attendxpress.role', role);
      ui.view = null; render(); window.scrollTo(0, 0);
    },
    toggleSide: () => { const a = $('#app'); a.classList.toggle('collapsed'); lsSet('localStorage', 'attendxpress.collapsed', a.classList.contains('collapsed') ? '1' : ''); },
    settings: openSettings,
    openCheckin: () => openCheckin(),
    scan: openScan,
    histSubj: el => { ui.histSubj = el.dataset.code; render(); },
    histPrev: () => { const [y, m] = ui.histMonth.split('-').map(Number); const d = new Date(y, m - 2, 1); ui.histMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; render(); },
    histNext: () => { const [y, m] = ui.histMonth.split('-').map(Number); const d = new Date(y, m, 1); ui.histMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; render(); },
    openExcuse: el => openExcuse(el.dataset.code, el.dataset.date),
    decInfo: el => {
      const x = S.excuses.find(e => e.id === el.dataset.id); if (!x) return;
      const ok = x.status === 'approved', ck = x.kind === 'checkin';
      toast(ck ? (ok ? `${x.subject}: check-in request approved. You are marked Present.` : `${x.subject}: check-in request declined.`)
        : (ok ? `${x.subject}: excuse approved. You are marked Excused.` : `${x.subject}: excuse declined.`), ok ? 'ok' : 'err');
      const i = S.subjects.findIndex(sj => sj.code === x.subject);
      if (i >= 0 && $('#deck')) { deckIdx = i; deckPause = Date.now() + 30000; deckLayout(); }
    },
    showAllSubj: () => { ui.all = true; render(); },
    openSheet: el => { ui.subj = el.dataset.code; ui.date = todayStr(); ui.all = false; ui.view = 'sheet'; render(); window.scrollTo(0, 0); },
    mark: el => { setMark(ui.subj, ui.date, el.dataset.sid, el.dataset.st); const hasAny = !!S.records[key(ui.subj, ui.date)]; ui.attDirty = hasAny; const fr = $('#finishRow'); if (fr) fr.style.display = hasAny ? '' : 'none'; renderRoster(); },
    markAll: () => {
      if (sheetGate(ui.subj, ui.date)) { toast(sheetGate(ui.subj, ui.date)); return; }
      const k = key(ui.subj, ui.date); const rec = S.records[k] || (S.records[k] = {}); let n = 0;
      S.students.forEach(s => { if (!rec[s.id] || !rec[s.id].s) { rec[s.id] = Object.assign({}, rec[s.id], { s: 'P' }); n++; } });
      if (!n) {
        let cleared = 0;
        S.students.forEach(s => { if (rec[s.id] && rec[s.id].s === 'P') { if (rec[s.id].n) delete rec[s.id].s; else delete rec[s.id]; cleared++; } });
        if (!Object.keys(rec).length) delete S.records[k];
        const hasAny = !!S.records[k]; ui.attDirty = hasAny; const fr = $('#finishRow'); if (fr) fr.style.display = hasAny ? '' : 'none';
        save(); renderRoster();
        toast(cleared ? `Cleared ${plural(cleared, 'present mark')}.` : 'Everyone is already marked.');
        return;
      }
      if (!Object.keys(rec).length) delete S.records[k];
      ui.attDirty = true; const fr = $('#finishRow'); if (fr) fr.style.display = '';
      save(); renderRoster();
      toast(`Marked ${plural(n, 'student')} present. Anyone you already marked was kept.`, 'ok');
    },
    note: el => {
      const sid = el.dataset.sid; const st = student(sid); const m = (S.records[key(ui.subj, ui.date)] || {})[sid] || {};
      openModal(`${modalHead('Note')}<form data-form="note" class="stack"><input type="hidden" name="sid" value="${esc(sid)}">
        <p><strong>${esc(st.name)}</strong><br><small>${esc(ui.subj)} - ${esc(fmtDate(ui.date))}</small></p>
        <label class="field"><span class="lbl">Reason or remark (example: medical certificate, school event)</span><textarea name="n" maxlength="200">${esc(m.n || '')}</textarea></label>
        <div class="actions"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save note</button></div></form>`);
    },
    startSession: () => {
      if (sheetGate(ui.subj, ui.date)) { toast(sheetGate(ui.subj, ui.date)); return; }
      S.sessions = S.sessions.filter(s => s.expiresAt > Date.now() && s.subject !== ui.subj);
      const used = new Set(S.sessions.map(s => s.code)); let code;
      const rnd = n => { const a = new Uint32Array(1); (window.crypto || { getRandomValues: x => { x[0] = Math.random() * 4e9; } }).getRandomValues(a); return a[0] % n; };
      const half = min1 => { const k = rnd(10); if (k < 2) { const d = min1 + rnd(10 - min1); return `${d}${d}${d}`; } if (k < 4) return `${min1 + rnd(10 - min1)}00`; return `${min1 + rnd(10 - min1)}${rnd(10)}0`; };
      do { code = half(1) + half(0); } while (used.has(code));
      S.sessions.push({ id: uid(), code, subject: ui.subj, date: ui.date, startedAt: Date.now(), expiresAt: Date.now() + S.settings.sessionMin * 60000 });
      save(); render(); toast('Check-in is open. Show the QR or code to the class.', 'ok');
    },
    extend: () => { const s = sessionFor(ui.subj, ui.date); if (s) { s.expiresAt += 5 * 60000; save(); render(); } },
    endSession: () => {
      const el = $('.session'), reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const idx = el ? Array.prototype.indexOf.call(el.parentNode.children, el) : -1;
      const ghost = el && !reduce ? el.cloneNode(true) : null;
      if (ghost) { ghost.style.maxHeight = el.offsetHeight + 'px'; ghost.classList.remove('enter'); }
      S.sessions = S.sessions.filter(s => !(s.subject === ui.subj && s.date === ui.date)); save(); render(); toast('Check-in closed.');
      if (ghost) {
        const page = $('#main .page'); if (!page) return;
        page.insertBefore(ghost, page.children[idx] || null);
        void ghost.offsetHeight; ghost.classList.add('leaving');
        setTimeout(() => ghost.remove(), 420);
      }
    },
    editSheet: () => { ui.editing = true; ui.attDirty = true; render(); },
    finish: () => {
      const k = key(ui.subj, ui.date); const rec = S.records[k] || {};
      const un = S.students.filter(s => !rec[s.id] || !rec[s.id].s);
      const done = () => {
        const r = S.records[k] || (S.records[k] = {});
        un.forEach(s => { r[s.id] = Object.assign({}, r[s.id], { s: 'A' }); });
        S.sessions = S.sessions.filter(s => !(s.subject === ui.subj && s.date === ui.date));
        if (!Object.keys(r).length) delete S.records[k];
        S.saved = S.saved || {}; S.saved[k] = true;
        ui.attDirty = false; ui.editing = false;
        save(); render(); toast('Attendance saved.', 'ok');
      };
      if (un.length) confirmModal(`${plural(un.length, 'student')} not marked yet. They will be marked <strong>Absent</strong>. Continue?`, 'Mark absent & save', done);
      else done();
    },
    approve: el => resolveExcuse(el.dataset.id, true),
    decline: el => resolveExcuse(el.dataset.id, false),
    exportCsv: exportCsv,
    print: () => window.print(),
    addSubject: () => subjectForm(null),
    editSubject: el => subjectForm(subject(el.dataset.code)),
    delSubject: el => {
      const code = el.dataset.code;
      confirmModal(`Delete <strong>${esc(code)}</strong> and all of its attendance records? This cannot be undone.`, 'Delete', () => {
        S.subjects = S.subjects.filter(s => s.code !== code);
        Object.keys(S.records).forEach(k => { if (splitKey(k).code === code) delete S.records[k]; });
        S.sessions = S.sessions.filter(s => s.subject !== code); S.excuses = S.excuses.filter(x => x.subject !== code);
        save(); render(); toast('Subject deleted.');
      }, true);
    },
    delStudent: el => {
      const st = student(el.dataset.sid);
      confirmModal(`Remove <strong>${esc(st.name)}</strong> from BSIT 2B? Their attendance records will be deleted too.`, 'Remove', () => {
        S.students = S.students.filter(s => s.id !== st.id);
        for (const k in S.records) { delete S.records[k][st.id]; if (!Object.keys(S.records[k]).length) delete S.records[k]; }
        S.excuses = S.excuses.filter(x => x.sid !== st.id);
        save(); render(); toast('Student removed.');
      }, true);
    },
    switchStudent: () => { me = null; lsSet('localStorage', 'attendxpress.me', ''); closeModal(); ui.view = null; render(); },
    resetData: () => confirmModal('Reset everything back to the sample data? Your changes will be lost.', 'Reset', () => {
      S = seed(); save(); ui.subj = null; ui.view = null; closeModal(); render(); toast('Sample data restored.', 'ok');
    }, true)
  };

  function resolveExcuse(id, ok) {
    const x = S.excuses.find(e => e.id === id); if (!x) return;
    x.status = ok ? 'approved' : 'declined'; x.seen = false;
    const ci = x.kind === 'checkin';
    if (ok) {
      const k = key(x.subject, x.date); const rec = S.records[k] || (S.records[k] = {});
      rec[x.sid] = ci ? { s: 'P', n: 'Check-in request approved' } : { s: 'E', n: 'Excused: ' + x.reason };
      ui.subj = x.subject; ui.date = x.date; ui.all = true;
    }
    save(); render(); toast(ok ? (ci ? `Approved. Marked Present in ${x.subject}.` : `Approved. Marked Excused in ${x.subject}.`) : 'Request declined.', ok ? 'ok' : '');
  }

  const forms = {
    pick: f => { me = f.sid.value; lsSet('localStorage', 'attendxpress.me', me); ui.view = null; render(); const c = pendingCode; if (c) { pendingCode = null; openCheckin(c); } },
    checkin: f => { const code = f.code.value; showCheckInResult(doCheckIn(code), code); },
    checkinReq: f => {
      const code = f.subject.value, date = todayStr();
      const cur = (S.records[key(code, date)] || {})[me];
      if (cur && (cur.s === 'P' || cur.s === 'L')) { closeModal(); toast('You are already marked for that class.'); return; }
      if (S.excuses.some(x => x.kind === 'checkin' && x.sid === me && x.subject === code && x.date === date && x.status === 'pending')) { closeModal(); toast('You already sent a request for that class.'); return; }
      S.excuses.push({ id: uid(), kind: 'checkin', sid: me, subject: code, date, reason: f.note.value.trim() || 'Asking to be checked in.', hasDoc: false, status: 'pending', createdAt: Date.now() });
      save(); closeModal(); render(); toast('Request sent to your instructor.', 'ok');
    },
    excuse: f => {
      const [code, date] = f.ab.value.split('|');
      S.excuses.push({ id: uid(), sid: me, subject: code, date, reason: f.reason.value.trim(), hasDoc: f.doc.checked, status: 'pending', createdAt: Date.now() });
      save(); closeModal(); render(); toast('Request sent to your instructor.', 'ok');
    },
    note: f => {
      const sid = f.sid.value; const k = key(ui.subj, ui.date); const rec = S.records[k] || (S.records[k] = {});
      const n = f.n.value.trim(); const cur = rec[sid] || {};
      if (n) rec[sid] = Object.assign({}, cur, { n }); else { delete cur.n; if (cur.s) rec[sid] = cur; else delete rec[sid]; }
      if (!Object.keys(rec).length) delete S.records[k];
      save(); closeModal(); renderRoster(); toast('Note saved.', 'ok');
    },
    addStudent: f => {
      const id = f.id.value.trim(); const name = f.name.value.trim().replace(/\s+/g, ' ');
      if (S.students.some(s => s.id === id)) { toast('That student ID already exists.', 'err'); return; }
      S.students.push({ id, name }); save(); render(); toast('Student added.', 'ok');
    },
    subject: f => {
      const orig = f.orig.value; const code = f.code.value.trim().toUpperCase();
      const slots = $$('.slot-row', f).map(r => ({ d: +r.querySelector('[name=sd]').value, start: r.querySelector('[name=ss]').value, end: r.querySelector('[name=se]').value }));
      if (!slots.length) { toast('Add at least one class time.', 'err'); return; }
      if (slots.some(x => !x.start || !x.end || toMin(x.end) <= toMin(x.start))) { toast('End time must be after the start time.', 'err'); return; }
      if (slots.some((x, i) => slots.some((y, k) => k > i && y.d === x.d && toMin(x.start) < toMin(y.end) && toMin(y.start) < toMin(x.end)))) { toast('Two times on the same day overlap.', 'err'); return; }
      slots.sort((a, b) => a.d - b.d || a.start.localeCompare(b.start));
      if (!orig && subject(code)) { toast('That course code already exists.', 'err'); return; }
      const obj = { code, name: f.name.value.trim(), instructor: f.instructor.value.trim(), room: f.room.value.trim(), slots };
      if (orig) { const o = subject(orig); delete o.days; delete o.start; delete o.end; Object.assign(o, obj); }
      else { obj.color = COLORS[S.subjects.length % COLORS.length]; S.subjects.push(obj); }
      save(); closeModal(); render(); toast('Subject saved.', 'ok');
    },
    settings: f => {
      Object.assign(S.settings, {
        term: (f.term.value.trim() || S.settings.term), maxAbs: Math.max(1, +f.maxAbs.value), lateMin: Math.max(0, +f.lateMin.value),
        sessionMin: Math.max(1, +f.sessionMin.value), periodWeeks: Math.max(1, +f.periodWeeks.value), termStart: f.termStart.value, sem2Start: f.sem2Start.value, dark: f.dark.checked
      });
      save(); closeModal(); render(); toast('Settings saved.', 'ok');
    }
  };

  document.addEventListener('click', e => {
    if (e.target.id === 'modal') { closeModal(); return; }
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = actions[el.dataset.act]; if (fn) fn(el, e);
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault(); const fn = forms[f.dataset.form]; if (fn) fn(f);
  });
  document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.ui; if (!k) return;
    ui[k] = e.target.value || (k === 'date' || k === 'repDate' ? todayStr() : '');
    if (k === 'date') { ui.all = false; const day = S.subjects.filter(x => hasDay(x, parse(ui.date).getDay())); if (day.length && !day.some(x => x.code === ui.subj)) ui.subj = day[0].code; }
    render();
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'q') { ui.q = e.target.value; renderRoster(); }
    if (e.target.name === 'code' && e.target.closest('form[data-form=checkin]')) {
      const d = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.value = d.length > 3 ? d.slice(0, 3) + ' ' + d.slice(3) : d;
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#modal').hidden) { closeModal(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.subj-ring, th.sortable')) { e.preventDefault(); e.target.click(); return; }
    const row = e.target.closest && e.target.closest('.roster-row');
    if (!row || e.ctrlKey || e.metaKey || e.altKey) return;
    const sid = row.dataset.sid; const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (k === 'P' || k === 'L' || k === 'A' || k === 'E') {
      e.preventDefault(); if (sheetGate(ui.subj, ui.date)) return; setMark(ui.subj, ui.date, sid, k); renderRoster();
      const nr = Array.from($$('.roster-row')).find(r => r.dataset.sid === sid); if (nr) nr.focus();
    } else if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault(); const n = k === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling; if (n && n.classList.contains('roster-row')) n.focus();
    }
  });
  const seenToast = new Set();
  function afterRemote(before) {
    if (role === 'instructor' && pendingCount() > before) { const n = S.excuses.filter(x => x.status === 'pending').sort((p, q) => q.createdAt - p.createdAt)[0], st = n && student(n.sid); toast(`New ${n && n.kind === 'checkin' ? 'check-in' : 'excuse'} request${st ? ' from ' + givenName(st.name) : ''}.`, 'ok'); }
    if (role === 'student' && me) { const d = unseenDecisions().sort((p, q) => q.createdAt - p.createdAt)[0]; if (d && !seenToast.has(d.id + d.status)) { seenToast.add(d.id + d.status); toast(`Your ${d.kind === 'checkin' ? 'check-in' : 'excuse'} request was ${d.status}.`, d.status === 'approved' ? 'ok' : 'err'); } }
    if ($('#modal').hidden) render();
  }
  window.addEventListener('storage', e => {
    if (sync.on) return;
    if (e.key === KEY && e.newValue) {
      try { const before = pendingCount(); S = JSON.parse(e.newValue); afterRemote(before); } catch (err) { /* ignore */ }
    }
  });

  /* ---- live sync connection ---- */
  function setDot(state) { const d = $('#syncDot'); if (d) { d.dataset.s = state; d.title = state === 'live' ? 'Live sync is on' : 'Reconnecting...'; } }
  function lsStore() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
  function maybeOpenPending() { if (pendingCode && me) { const c = pendingCode; pendingCode = null; openCheckin(c); } }
  function syncConnect() {
    const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    sync.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello' }));
    ws.onmessage = ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === 'empty') { sync.ready = true; sync.base = clone(S); ws.send(JSON.stringify({ t: 'full', state: S })); setDot('live'); maybeOpenPending(); return; }
      if (m.t === 'state') {
        const dark = S.settings && S.settings.dark;
        const before = pendingCount();
        S = m.state; S.sessions = S.sessions || []; S.excuses = S.excuses || []; S.settings = S.settings || {};
        S.settings.dark = !!dark;
        sync.base = clone(S); sync.ready = true; lsStore(); setDot('live');
        if (migrateSched(S)) save();
        if ($('#modal').hidden) render();
        maybeOpenPending(); afterRemote(before); return;
      }
      if (m.t === 'patch') {
        const before = pendingCount();
        applyOps(S, m.ops); applyOps(sync.base, m.ops); lsStore();
        afterRemote(before);
      }
    };
    ws.onclose = () => { sync.ready = false; setDot('off'); setTimeout(syncConnect, 2000); };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* ignore */ } };
  }
  function syncStart() {
    if (!/^https?:$/.test(location.protocol) || !window.fetch || !window.WebSocket) { maybeOpenPending(); return; }
    const t = setTimeout(maybeOpenPending, 2500);
    fetch('/api/ping', { cache: 'no-store' }).then(r => r.json()).then(j => {
      if (!j || !j.axp) throw new Error('no server');
      sync.on = true; sync.lan = j.lan || [];
      syncConnect();
    }).catch(() => { clearTimeout(t); maybeOpenPending(); });
  }

  /* =====================================================================
     Clock + countdowns
     ===================================================================== */
  function tickClock() {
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
  function tick() {
    if (tickClock() && $('#modal').hidden) { render(); toast('Check-in closed.'); }
  }

  /* =====================================================================
     Start
     ===================================================================== */
  let pendingCode = null;
  function init() {
    $('#btnSide').innerHTML = ic('menu');
    $('#btnSide').dataset.act = 'toggleSide';
    $('#btnSettings').innerHTML = ic('sliders');
    if (lsGet('localStorage', 'attendxpress.collapsed')) $('#app').classList.add('collapsed');
    const m = /[?&]code=(\d{6})/.exec(location.search);
    if (m) { pendingCode = m[1]; role = 'student'; lsSet('sessionStorage', 'axp.role', 'student'); try { history.replaceState(null, '', location.href.split('?')[0]); } catch (e) { /* ignore */ } }
    render();
    syncStart();
    if (mq.addEventListener) mq.addEventListener('change', () => render());
    setInterval(tick, 1000);
  }
  init();
})();
