/* Simple view: students on phones. Big button, subject deck, one-line status and today's classes. */
import { esc, fmtTime, toMin, plural, DOW } from '../../utils.js';
import { ic } from '../../icons.js';
import { S, me } from '../../state.js';
import { schedGroups } from '../../schedule.js';
import { student, stats, unseenDecisions, worstLevel, markOf } from '../../attendance.js';
import { studentDay } from '../../checkin.js';
import { seedDeck } from '../../deck.js';
import { checkinButton, classRow } from './shared.js';

/** Headline and subtext under the deck, most important state first. */
function headline(day) {
  const { today, act, todays, ciList, requested, notYet, done, excuse, lateCode } = day;
  const dec = unseenDecisions().filter(x => x.date === today).sort((p, q) => q.createdAt - p.createdAt)[0];
  if (dec) {
    const checkin = dec.kind === 'checkin';
    return {
      head: (checkin ? 'Check-in ' : 'Excuse ') + dec.status,
      sub: dec.status === 'approved' ? `${dec.subject} - marked ${checkin ? 'Present' : 'Excused'}.` : `${dec.subject} - ask your instructor.`
    };
  }
  if (requested) return { head: 'Request sent', sub: 'Waiting for your instructor to check you in.' };
  if (excuse) return excuse.sent
    ? { head: 'Excuse sent', sub: 'Waiting for your instructor.' }
    : { head: `You're absent for ${excuse.code}`, sub: 'You can send an excuse to your instructor.' };
  if (lateCode) return { head: `You're late for ${lateCode}`, sub: 'Get an admission slip to enter class.' };
  if (done && !notYet && (act.length || ciList.length)) return { head: "You're checked in", sub: 'Nothing else to do. Enjoy your class.' };
  if (act.length) return { head: 'Check-in is open', sub: '' };
  if (notYet && todays.length) {
    const first = todays.slice().sort((p, q) => toMin(p.start) - toMin(q.start))[0];
    return { head: 'No class yet', sub: `Check-in opens when ${first.code} starts at ${fmtTime(first.start)}.` };
  }
  if (todays.length) return { head: 'Not checked in yet', sub: 'Your instructor has not opened check-in. You can send a request.' };
  return { head: 'No classes today', sub: '' };
}

function deckCard(s, k, sid, curCode, now, nowMin) {
  const x = stats(sid, [s.code]);
  const slots = schedGroups(s).map(g => {
    const on = g.days.includes(now.getDay()) && toMin(g.start) <= nowMin && nowMin < toMin(g.end);
    return `<div class="dc-slot${on ? ' hl' : ''}"><span>${g.days.map(d => DOW[d]).join(', ')}</span><span>${fmtTime(g.start)} - ${fmtTime(g.end)}</span></div>`;
  }).join('');
  const counts = [['P', 'Present', 'kp'], ['L', 'Late', 'kl'], ['A', 'Absent', 'ka'], ['E', 'Excused', 'ke']]
    .map(([k2, label, cls]) => `<span><i title="${label}">${k2}</i><b class="${cls}">${x[k2]}</b></span>`).join('');
  const cur = s.code === curCode;
  return `<div class="deck-card${cur ? ' current' : ''}" data-i="${k}" style="--c:${esc(s.color || '#0057B8')}">
          <div class="dc-code">${esc(s.code)}${cur ? '<span class="dc-now">NOW</span>' : ''}</div>
          <div class="dc-name">${esc(s.name)}</div>
          <div class="dc-meta">${slots}<span>${esc(s.room)}</span><span>${esc(s.instructor)}</span></div>
          <div class="dc-abs">${counts}</div>
        </div>`;
}

const cardsHidden = () => { try { return localStorage.getItem('attendxpress.hideCards') === '1'; } catch { return false; } };
const EYE_BTN = () => `<button type="button" class="deck-eye" data-act="deckEye" aria-label="${cardsHidden() ? 'Show cards' : 'Hide cards'}" title="${cardsHidden() ? 'Show cards' : 'Hide cards'}">${ic(cardsHidden() ? 'eyeoff' : 'eye')}</button>`;
const RESET_BTN = () => `<button type="button" class="deck-reset" data-act="deckReset" aria-label="Back to current subject" title="Back to current subject">${ic('rotatecw')}</button>`;

export function viewSimple() {
  const st = student(me), day = studentDay(st), { now, today, nowMin, todays, act } = day;
  const overall = stats(st.id, null);
  const live = todays.find(s => toMin(s.start) <= nowMin && nowMin < toMin(s.end));
  const curCode = (act[0] && act[0].subject) || (live || {}).code;
  const curIdx = Math.max(0, S.subjects.findIndex(s => s.code === curCode));
  seedDeck(curIdx);
  const { head, sub } = headline(day);
  const lv = worstLevel(st.id);
  const absCls = lv === 'crit' ? 'abs-crit' : lv === 'warn' ? 'abs-warn' : '';
  return `<section class="page simple-page">
      ${checkinButton(day)}
      <div class="sv-center">
        <div class="deck${cardsHidden() ? ' cards-off' : ''}" id="deck" data-cur="${curIdx}">${EYE_BTN()}${RESET_BTN()}${S.subjects.map((s, k) => deckCard(s, k, st.id, curCode, now, nowMin)).join('')}</div>
        <h1>${esc(head)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}
      </div>
      ${todays.length ? `<div class="card flush"><div class="card-title"><h2>Today</h2></div>${todays.map(s => classRow(s, markOf(s.code, today, st.id), now, today)).join('')}</div>` : ''}
      <div class="sv-foot"><span>${overall.pct}% attendance - <span class="${absCls}">${plural(overall.A, 'absence')}</span> - ${overall.L} late</span><button type="button" class="link-btn" data-act="fullView">Full view</button></div>
    </section>`;
}
