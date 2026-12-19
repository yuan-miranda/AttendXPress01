/* Navigation and view routing. render() rebuilds the nav and the current screen from state. */
import { $ } from './utils.js';
import { ic } from './icons.js';
import { S, me, role, teacher, ui, save, setMe, setRole, setTeacher, isSimple, resetUiDates, booting, synced } from './state.js';
import { cfg } from './config.js';
import { applyFont } from './font.js';
import { getTimeOffset, setTimeOffset } from './time.js';
import { student, subject, mine, pendingCount, unseenDecisions, clearStatsCache } from './attendance.js';
import { addNoticeClose } from './ui.js';
import { tickClock } from './clock.js';
import { deckLayout } from './deck.js';
import { viewLogin, viewNewPassword } from './views/login.js';
import { acct } from './accounts.js';
import { viewSimple } from './views/student/simple.js';
import { viewHome } from './views/student/home.js';
import { viewSubjects } from './views/student/subjects.js';
import { viewHistory } from './views/student/history.js';
import { viewExcuses } from './views/student/excuses.js';
import { viewOverview } from './views/instructor/overview.js';
import { viewSheet } from './views/instructor/sheet.js';
import { renderRoster } from './views/instructor/roster.js';
import { viewRequests } from './views/instructor/requests.js';
import { viewReports } from './views/instructor/reports.js';
import { viewClass } from './views/instructor/class.js';
import { viewAdmin } from './views/admin.js';

const NAV = {
  student: [['home', 'Home', 'home'], ['subjects', 'Subjects', 'book'], ['history', 'Attendance', 'calendar'], ['excuses', 'Excuses', 'file']],
  instructor: [['overview', 'Overview', 'layout'], ['sheet', 'Attendance', 'check'], ['requests', 'Requests', 'file'], ['reports', 'Reports', 'chart'], ['class', 'Class', 'users']]
};
const VIEWS = {
  student: { home: viewHome, subjects: viewSubjects, history: viewHistory, excuses: viewExcuses },
  instructor: { overview: viewOverview, sheet: viewSheet, requests: viewRequests, reports: viewReports, class: viewClass, admin: viewAdmin }
};

// Older data said "1st Semester"; STI calls it a term.

function navHtml(items) {
  return items.map(([id, label, icon]) => {
    const count = id === 'requests' ? pendingCount() : (id === 'excuses' && role === 'student' ? unseenDecisions().length : 0);
    return `<button data-act="nav" data-view="${id}" ${ui.view === id ? 'aria-current="page"' : ''}>${ic(icon)}<span class="lbl">${label}</span>${count ? `<span class="count" aria-label="${count} new">${count}</span>` : ''}</button>`;
  }).join('');
}

function viewNotListed() {
  return `<section class="page login-page"><div class="card stack login-card">
      <h1>You are not on the class list</h1>
      <p class="muted">Your login works, but your name is not in this class yet. Ask your instructor to add you in the Class tab.</p>
      <button type="button" class="btn big" data-act="logout">Log out</button></div></section>`;
}

let lastViewKey = null, hadSession = false;

export function render() {
  clearStatsCache();
  const off = S.settings.timeOffset || 0;
  if (off !== getTimeOffset()) { setTimeOffset(off); resetUiDates(); }
  document.documentElement.dataset.theme = S.settings.dark ? 'dark' : 'light';
  applyFont();
  $('#termLabel').textContent = cfg.term;
  // The signed-in account decides the role: students see the student side, instructors their own subjects.
  const acc = acct;
  if (booting || (acc && !acc.mustChange && !synced)) {   // waiting for the server: who is this, and the class data
    document.documentElement.classList.add('login');
    $('#main').innerHTML = '<div class="card" style="margin:16px">Loading...</div>';
    return;
  }
  document.documentElement.classList.toggle('login', !acc || acc.mustChange);
  if (acc) {
    const r = acc.role === 'admin' ? 'instructor' : acc.role;   // an admin sees the instructor screens for every subject, plus the Admin tab
    if (role !== r) setRole(r);
    if (acc.role === 'student' && me !== acc.id) setMe(acc.id);
    if (acc.role === 'instructor' && teacher !== acc.name) setTeacher(acc.name);
    if (acc.role === 'admin' && (teacher || me)) { setTeacher(null); setMe(null); }
  } else if (me || teacher) { setMe(null); setTeacher(null); }
  if (me && !student(me)) setMe(null);   // student was removed
  if (role === 'student' && me && ui.view === 'excuses') {   // opening Excuses marks decisions as seen
    const unseen = unseenDecisions();
    if (unseen.length) { unseen.forEach(x => { x.seen = true; }); save(); }
  }

  const items = NAV[role].concat(acc && acc.role === 'admin' ? [['admin', 'Accounts', 'users']] : []);
  if (!ui.view || !items.some(i => i[0] === ui.view)) ui.view = items[0][0];
  if (!ui.subj || !subject(ui.subj)) ui.subj = mine()[0] ? mine()[0].code : null;
  if (!ui.histSubj || (ui.histSubj !== 'all' && !subject(ui.histSubj))) ui.histSubj = 'all';
  if (ui.repSubj !== 'all' && !subject(ui.repSubj)) ui.repSubj = 'all';
  $('#nav').innerHTML = navHtml(items);

  const notListed = !!acc && acc.role === 'student' && !student(acc.id);   // logged in, but not on the class list
  const simple = isSimple();
  const html = !acc ? viewLogin() : acc.mustChange ? viewNewPassword() : notListed ? viewNotListed() : simple ? viewSimple() : VIEWS[role][ui.view]();
  document.documentElement.classList.toggle('simple', simple);

  // Re-rendering the same screen keeps the scroll position and skips the entrance animation.
  const vk = role + '|' + (simple ? 'simple' : ui.view) + '|' + me + '|' + teacher, same = vk === lastViewKey, sy = window.scrollY;
  lastViewKey = vk;
  $('#main').classList.toggle('no-anim', same);
  $('#main').innerHTML = html;
  if (same) window.scrollTo(0, sy);

  const ses = $('.session'); if (ses && !hadSession) ses.classList.add('enter'); hadSession = !!ses;
  if (ui.view === 'sheet' && role === 'instructor') renderRoster();
  tickClock(); addNoticeClose(); deckLayout();
}
