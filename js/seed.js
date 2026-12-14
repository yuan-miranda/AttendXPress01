/* Sample data for a fresh install (and "Reset demo data"). Deterministic: same seed, same records. */
import { ymd, parse, addDays, uid } from './utils.js';
import { cfg } from './config.js';
import { hasDay } from './schedule.js';

export const COLORS = ['#0057B8', '#d97706', '#0f9d6b', '#8b3ffc', '#d12771', '#0891b2', '#e11d48', '#65a30d'];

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

export const SEED_SUBJECTS = [
  { code: 'RIZAL', name: 'Life and Works of Rizal', instructor: 'Lovely Princess Tangcangco', room: 'TBA', slots: [{ d: 1, start: '12:30', end: '14:30' }, { d: 2, start: '11:00', end: '12:00' }] },
  { code: 'OS', name: 'Platform Technology (Operating Systems)', instructor: 'Kar-El Paulino', room: 'TBA', slots: [{ d: 1, start: '14:30', end: '16:30' }, { d: 2, start: '08:00', end: '11:00' }] },
  { code: 'RPH', name: 'Readings in Philippine History', instructor: 'Ivonie Joice Toribio', room: 'TBA', slots: [{ d: 1, start: '16:30', end: '18:00' }, { d: 4, start: '08:00', end: '09:30' }] },
  { code: 'OOP', name: 'Object-Oriented Programming', instructor: 'Jonelle Angelo Cenita', room: 'TBA', slots: [{ d: 2, start: '13:00', end: '15:00' }, { d: 2, start: '15:00', end: '18:00' }] },
  { code: 'HCI', name: 'Human-Computer Interaction', instructor: 'Jocelyn Ocampo', room: 'TBA', slots: [{ d: 4, start: '10:00', end: '12:00' }, { d: 5, start: '10:00', end: '12:00' }, { d: 5, start: '13:00', end: '14:00' }] },
  { code: 'DSA', name: 'Data Structures and Algorithms', instructor: 'Kar-El Paulino', room: 'TBA', slots: [{ d: 4, start: '13:00', end: '15:00' }, { d: 5, start: '14:00', end: '17:00' }] },
  { code: 'PATHFIT3', name: 'P.E./PATHFIT 3: Individual-Dual Sports', instructor: 'Billy Joe Salumbides', room: 'TBA', slots: [{ d: 4, start: '15:00', end: '17:00' }] },
  { code: 'COMM', name: 'Principles of Communication', instructor: 'Jocelyn Enrile', room: 'TBA', slots: [{ d: 5, start: '07:00', end: '10:00' }] }
];



export function seed() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const settings = { dark: false };
  const students = SEED_STUDENTS.slice(0, 3).map((name, i) => ({ id: `02000${String(214000 + i * 37).padStart(6, '0')}`, name }));
  students.push({ id: '02000339829', name: 'Miranda, Yuan Ezekiel A.' });
  const subjects = SEED_SUBJECTS.map((s, i) => Object.assign({}, s, { color: COLORS[i % COLORS.length] }));
  const rnd = mulberry32(2026);
  const prop = students.map((_, i) => [4, 13, 22].includes(i) ? 0.22 : [1, 8, 17, 26].includes(i) ? 0.12 : 0.03);
  const records = {};
  for (let d = parse(cfg.termStart); d < today; d = addDays(d, 1)) {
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
  // one sample excuse request (for the third student)
  const excuses = [];
  const sample = students[2];
  const keys = Object.keys(records).sort().reverse();
  for (const k of keys) {
    if (records[k][sample.id] && records[k][sample.id].s === 'A') {
      const i = k.indexOf('|');
      excuses.push({ id: uid(), sid: sample.id, subject: k.slice(i + 1), date: k.slice(0, i), reason: 'I had a fever and went to the clinic.', hasDoc: true, status: 'pending', createdAt: Date.now() });
      break;
    }
  }
  return { v: 1, settings, students, subjects, records, sessions: [], excuses };
}
