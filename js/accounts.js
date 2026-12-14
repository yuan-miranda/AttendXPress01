/* Login, as seen from the browser. The server holds the accounts and the (hashed) passwords and checks every
   login; the browser only keeps a login token and the signed-in person's name, role and id. */
import { lsGet, lsSet } from './utils.js';

const TOKEN_KEY = 'attendxpress.token';
export let DOMAIN = 'baliuag.sti.edu.ph';
export const setDomain = d => { if (d) DOMAIN = d; };

export const getToken = () => lsGet('localStorage', TOKEN_KEY) || '';
export const setToken = t => lsSet('localStorage', TOKEN_KEY, t || '');

/** The signed-in person from the server: { email, role, id, name, mustChange }, or null. */
export let acct = null;
export const setAcct = a => { acct = a; };

async function api(path, body, token) {
  try {
    const r = await fetch(path, {
      method: body ? 'POST' : 'GET', cache: 'no-store',
      headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
    const j = await r.json().catch(() => ({}));
    return Object.assign({ ok: r.ok, status: r.status }, j);
  } catch { return { ok: false, status: 0, error: 'Cannot reach the server. Check your connection.' }; }
}

export const apiLogin = (email, password) => api('/api/login', { email, password });
export const apiMe = () => api('/api/me', null, getToken());
export const apiPassword = newPassword => api('/api/password', { newPassword }, getToken());
export const apiAdminUsers = () => api('/api/admin/users', null, getToken());
export const apiAdmin = (action, email) => api('/api/admin/' + action, { email }, getToken());
export const apiLogout = () => api('/api/logout', {}, getToken());
