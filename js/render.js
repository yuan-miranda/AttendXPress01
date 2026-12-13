/* Navigation and view routing. render() rebuilds the nav and the current screen from state. */
import { $, $$ } from './utils.js';
import { ic } from './icons.js';
import { S, me, role, ui, save, setMe, isSimple } from './state.js';
import { cfg } from './config.js';
import { applyFont } from './font.js';
import { student, subject, pendingCount, unseenDecisions, clearStatsCache } from './attendance.js';
import { addNoticeClose } from './ui.js';
import { tickClock } from './clock.js';
import { deckLayout } from './deck.js';
import { viewPick } from './views/student/pick.js';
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

const NAV = {
  student: [['home', 'Home', 'home'], ['subjects', 'Subjects', 'book'], ['history', 'Attendance', 'calendar'], ['excuses', 'Excuses', 'file']],
  instructor: [['overview', 'Overview', 'layout'], ['sheet', 'Attendance', 'check'], ['requests', 'Requests', 'file'], ['reports', 'Reports', 'chart'], ['class', 'Class', 'users']]
};
const VIEWS = {
  student: { home: viewHome, subjects: viewSubjects, history: viewHistory, excuses: viewExcuses },
  instructor: { overview: viewOverview, sheet: viewSheet, requests: viewRequests, reports: viewReports, class: viewClass }
};

// Older data said "1st Semester"; STI calls it a term.

function navHtml(items) {
  return items.map(([id, label, icon]) => {
    const count = id === 'requests' ? pendingCount() : (id === 'excuses' && role === 'student' ? unseenDecisions().length : 0);
    return `<button data-act="nav" data-view="${id}" ${ui.view === id ? 'aria-current="page"' : ''}>${ic(icon)}<span class="lbl">${label}</span>${count ? `<span class="count" aria-label="${count} new">${count}</span>` : ''}</button>`;
  }).join('');
}

let lastViewKey = null, hadSession = false;

export function render() {
  clearStatsCache();
  document.documentElement.dataset.theme = S.settings.dark ? 'dark' : 'light';
  applyFont();
  $('#termLabel').textContent = cfg.term;
  $$('.role-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.role === role)));
  if (me && !student(me)) setMe(null);   // student was removed
  if (role === 'student' && me && ui.view === 'excuses') {   // opening Excuses marks decisions as seen
    const unseen = unseenDecisions();
    if (unseen.length) { unseen.forEach(x => { x.seen = true; }); save(); }
  }

  const items = NAV[role];
  if (!ui.view || !items.some(i => i[0] === ui.view)) ui.view = items[0][0];
  if (!ui.subj || !subject(ui.subj)) ui.subj = S.subjects[0] ? S.subjects[0].code : null;
  if (!ui.histSubj || (ui.histSubj !== 'all' && !subject(ui.histSubj))) ui.histSubj = 'all';
  if (ui.repSubj !== 'all' && !subject(ui.repSubj)) ui.repSubj = 'all';
  $('#nav').innerHTML = navHtml(items);

  const simple = isSimple();
  const html = role === 'student' && !me && S.students.length ? viewPick() : simple ? viewSimple() : VIEWS[role][ui.view]();
  document.documentElement.classList.toggle('simple', simple);

  // Re-rendering the same screen keeps the scroll position and skips the entrance animation.
  const vk = role + '|' + (simple ? 'simple' : ui.view) + '|' + me, same = vk === lastViewKey, sy = window.scrollY;
  lastViewKey = vk;
  $('#main').classList.toggle('no-anim', same);
  $('#main').innerHTML = html;
  if (same) window.scrollTo(0, sy);

  const ses = $('.session'); if (ses && !hadSession) ses.classList.add('enter'); hadSession = !!ses;
  if (ui.view === 'sheet' && role === 'instructor') renderRoster();
  tickClock(); addNoticeClose(); deckLayout();
}
