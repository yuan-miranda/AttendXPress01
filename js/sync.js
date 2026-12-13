/* Live sync. When the page is served by server.py, every device shares one copy of the data:
   the full state arrives on connect, and each save() sends only the changes as patch ops
   ({ p: path, v: value } or { p: path, d: 1 } to delete). Array items are addressed by id or code.
   Without the server, other tabs on the same browser still stay in step through the storage event. */
import { S, KEY, role, me, pendingCode, setState, storeLocal, migrate, save, takePendingCode } from './state.js';
import { pendingCount, unseenDecisions, student, clearStatsCache } from './attendance.js';
import { givenName } from './utils.js';
import { toast, modalOpen } from './ui.js';
import { render } from './render.js';
import { openCheckin } from './modals/checkin.js';

export const sync = { ws: null, ready: false, base: null, lan: [], on: false };

const clone = o => JSON.parse(JSON.stringify(o));
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const keyOf = arr => (arr.length && arr.every(e => isObj(e) && e.id !== undefined) ? 'id'
  : arr.length && arr.every(e => isObj(e) && e.code !== undefined) ? 'code' : null);

/* ---- diff / patch (server.py applies the same ops) ---- */
function diff(a, b, p, ops) {
  if (isObj(a) && isObj(b)) {
    for (const k in b) {
      if (p.length === 1 && p[0] === 'settings' && k === 'dark') continue;   // dark mode is per device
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
  if (seg && typeof seg === 'object') {
    if (!Array.isArray(cur)) return undefined;
    const k = Object.keys(seg)[0]; return cur.find(e => e && e[k] === seg[k]);
  }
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

/** Sends local changes since the last sync. Called by save(). */
export function syncPush() {
  if (!sync.ready || !sync.ws || sync.ws.readyState !== 1) return;
  const ops = []; diff(sync.base, S, [], ops);
  if (!ops.length) return;
  sync.ws.send(JSON.stringify({ t: 'patch', ops }));
  sync.base = clone(S);
}

/* ---- reacting to changes from other devices ---- */
const toastedDecisions = new Set();
function afterRemote(pendingBefore) {
  if (role === 'instructor' && pendingCount() > pendingBefore) {
    const n = S.excuses.filter(x => x.status === 'pending').sort((p, q) => q.createdAt - p.createdAt)[0], st = n && student(n.sid);
    toast(`New ${n && n.kind === 'checkin' ? 'check-in' : 'excuse'} request${st ? ' from ' + givenName(st.name) : ''}.`, 'ok');
  }
  if (role === 'student' && me) {
    const d = unseenDecisions().sort((p, q) => q.createdAt - p.createdAt)[0];
    if (d && !toastedDecisions.has(d.id + d.status)) {
      toastedDecisions.add(d.id + d.status);
      toast(`Your ${d.kind === 'checkin' ? 'check-in' : 'excuse'} request was ${d.status}.`, d.status === 'approved' ? 'ok' : 'err');
    }
  }
  if (!modalOpen()) render();
}

/** Opens the check-in modal for a QR link once we know who the student is. */
function maybeOpenPending() { if (pendingCode && me) openCheckin(takePendingCode()); }

function onMessage(ws, m) {
  if (m.t === 'empty') {   // first device to connect seeds the server
    sync.ready = true; sync.base = clone(S);
    ws.send(JSON.stringify({ t: 'full', state: S }));
    maybeOpenPending();
    return;
  }
  if (m.t === 'state') {
    const dark = S.settings && S.settings.dark;
    const before = pendingCount();
    const next = m.state;
    next.sessions = next.sessions || []; next.excuses = next.excuses || []; next.settings = next.settings || {};
    next.settings.dark = !!dark;
    setState(next);
    sync.base = clone(S); sync.ready = true; storeLocal();
    if (migrate(S)) save();
    if (!modalOpen()) render();
    maybeOpenPending(); afterRemote(before);
    return;
  }
  if (m.t === 'patch') {
    const before = pendingCount();
    applyOps(S, m.ops); applyOps(sync.base, m.ops); clearStatsCache(); storeLocal();
    afterRemote(before);
  }
}

function connect() {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  sync.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello' }));
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch { return; } onMessage(ws, m); };
  ws.onclose = () => { sync.ready = false; setTimeout(connect, 2000); };
  ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
}

export function startSync() {
  window.addEventListener('storage', e => {
    if (sync.on || e.key !== KEY || !e.newValue) return;
    try { const before = pendingCount(); setState(JSON.parse(e.newValue)); afterRemote(before); } catch { /* ignore */ }
  });
  if (!/^https?:$/.test(location.protocol) || !window.fetch || !window.WebSocket) { maybeOpenPending(); return; }
  const t = setTimeout(maybeOpenPending, 2500);
  fetch('/api/ping', { cache: 'no-store' }).then(r => r.json()).then(j => {
    if (!j || !j.axp) throw new Error('no server');
    sync.on = true; sync.lan = j.lan || [];
    connect();
  }).catch(() => { clearTimeout(t); maybeOpenPending(); });
}
