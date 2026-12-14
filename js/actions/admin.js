/* Admin actions: reset a password, sign an account out. */
import { apiAdmin } from '../accounts.js';
import { toast, confirmModal } from '../ui.js';
import { loadUsers } from '../views/admin.js';

async function run(action, email, okMsg) {
  const r = await apiAdmin(action, email);
  if (!r.ok) { toast(r.error || 'That did not work.', 'err'); return; }
  toast(okMsg, 'ok'); loadUsers(true);
}

export const actions = {
  adminReset: el => confirmModal(`Reset the password for ${el.dataset.name}? They are signed out and must pick a new password at next login.`, 'Reset',
    () => run('reset', el.dataset.email, 'Password reset.'), true),
  adminSignout: el => run('signout', el.dataset.email, 'Signed out.')
};
export const forms = {};
