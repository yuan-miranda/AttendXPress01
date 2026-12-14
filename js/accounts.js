/* Login accounts, read from accounts.json: { email, role: 'student' | 'instructor', id, name }.
   An email is  lastname.xxxxxx@baliuag.sti.edu.ph  where xxxxxx is the last 6 digits of the ID (instructors too).
   Students added in the Class tab can sign in right away with the same pattern. */
import { S } from './state.js';

async function readAccounts() {
  try {
    const r = await fetch('accounts.json', { cache: 'no-cache' });
    return r.ok ? await r.json() : {};
  } catch { return {}; }
}

const data = await readAccounts();
export const DOMAIN = data.domain || 'baliuag.sti.edu.ph';
const list = Array.isArray(data.accounts) ? data.accounts : [];

const lastName = name => {
  const n = String(name || '').includes(',') ? name.split(',')[0] : String(name || '').trim().split(/\s+/).pop();
  return n.toLowerCase().replace(/[^a-z]/g, '');
};

export const emailFor = (name, id) => `${lastName(name)}.${String(id).replace(/\D/g, '').slice(-6)}@${DOMAIN}`;

/** The account for an email, or null. Matching ignores case and spaces. */
export function findAccount(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return null;
  const hit = list.find(a => a.email.toLowerCase() === e);
  if (hit) return hit;
  const st = S.students.find(s => emailFor(s.name, s.id) === e);   // students added in the Class tab
  return st ? { email: e, role: 'student', id: st.id, name: st.name } : null;
}
