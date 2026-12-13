/* Class schedules. A subject has slots: [{ d: weekday 0-6, start: 'HH:MM', end: 'HH:MM' }].
   Older data used { days, start, end }; slotsOf() reads both. */
import { S } from './state.js';
import { fmtTime, daysLabel } from './utils.js';

export function slotsOf(s) {
  return s.slots && s.slots.length ? s.slots : (s.days || []).map(d => ({ d, start: s.start, end: s.end }));
}

export function hasDay(s, wd) { return slotsOf(s).some(x => x.d === wd); }

export function firstStart(s) { return slotsOf(s).map(x => x.start).sort()[0] || ''; }

/** Every class meeting on a weekday, as subject copies carrying that slot's start/end, sorted by start time. */
export function entriesOn(wd) {
  const out = [];
  S.subjects.forEach(s => slotsOf(s).forEach(x => { if (x.d === wd) out.push(Object.assign({}, s, { start: x.start, end: x.end })); }));
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** Slots grouped by identical time range: [{ start, end, days: [1, 3] }], ordered by first day then start. */
export function schedGroups(s) {
  const m = new Map();
  slotsOf(s).slice().sort((a, b) => a.d - b.d).forEach(x => {
    const k = x.start + '-' + x.end;
    if (!m.has(k)) m.set(k, { start: x.start, end: x.end, days: [] });
    m.get(k).days.push(x.d);
  });
  return Array.from(m.values()).sort((a, b) => (a.days[0] || 7) - (b.days[0] || 7) || a.start.localeCompare(b.start));
}

export function schedText(s) {
  return schedGroups(s).map(g => `${daysLabel(g.days)} ${fmtTime(g.start)}-${fmtTime(g.end)}`).join(', ');
}
