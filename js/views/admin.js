/* Admin panel: every account, who has chosen their own password, and password reset / sign-out.
   The list comes from the server (/api/admin/users); the server only answers admins. */
import { $, esc } from '../utils.js';
import { apiAdminUsers } from '../accounts.js';
import { ui } from '../state.js';

let users = null, fetchedAt = 0, loading = false;
const ROLE = { admin: 'Admin', instructor: 'Instructor', student: 'Student' };

function rows(all) {
  const list = ui.adminRole ? all.filter(u => u.role === ui.adminRole) : all;   // the category dropdown
  if (!list.length) return '<div class="empty"><p>No accounts.</p></div>';
  return list.map(u => `<div class="list-row admin-row"><div class="admin-info"><strong class="admin-name">${esc(u.name)} <span class="badge ${u.role === 'student' ? 'info' : 'e'}">${ROLE[u.role] || esc(u.role)}</span></strong>`
    + `<small class="sub">${esc(u.email)}</small>`
    + `<small class="sub">${u.ownPassword ? 'Password: <b>' + (u.password ? esc(u.password) : 'not saved (set before this change)') + '</b>' : 'Starting password: <b>' + esc(u.password || '') + '</b>'}${u.loggedIn ? ' - logged in' : ''}</small></div>`
    + `<div class="admin-actions"><button class="btn small" data-act="adminSignout" data-email="${esc(u.email)}"${u.loggedIn ? '' : ' disabled'}>Sign out</button>`
    + `<button class="btn small danger" data-act="adminReset" data-email="${esc(u.email)}" data-name="${esc(u.name)}"${u.ownPassword ? '' : ' disabled'}>Reset password</button></div></div>`).join('');
}

function paint() {
  const box = $('#adminUsers');
  if (box && users) box.innerHTML = rows(users);
}

/** Loads the account list again (after a change, or when the list is a few seconds old). */
export async function loadUsers(force) {
  if (loading || (!force && users && Date.now() - fetchedAt < 5000)) return;
  loading = true;
  const r = await apiAdminUsers();
  loading = false;
  if (r.ok) { users = r.users; fetchedAt = Date.now(); paint(); }
  else { const box = $('#adminUsers'); if (box) box.innerHTML = `<div class="empty"><p>${esc(r.error || 'Could not load the accounts.')}</p></div>`; }
}

export function viewAdmin() {
  loadUsers();
  return `<section class="page"><div class="page-head"><div><h1>Accounts</h1><p>Accounts and passwords. Resetting a password signs the person out and puts them back on their starting password (they pick a new one at next login).</p></div></div>
      <div class="card flush"><div class="card-title"><h2>Accounts</h2>
        <select data-ui="adminRole" aria-label="Category">${[['', 'All'], ['admin', 'Admins'], ['instructor', 'Instructors'], ['student', 'Students']].map(([v, n]) => `<option value="${v}"${(ui.adminRole || '') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></div><div id="adminUsers">${users ? rows(users) : '<div class="empty"><p>Loading...</p></div>'}</div></div></section>`;
}
