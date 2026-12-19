/* Instructor reports: per-student totals for a day, week, grading period or whole term,
   sortable by any column, exportable to CSV and printable. */
import { esc, ymd, parse, addDays, fmtDate } from '../../utils.js';
import { ic } from '../../icons.js';
import { S, ui } from '../../state.js';
import { cfg } from '../../config.js';
import { mine, stats, levelOf, LEVEL_LABEL, RANK } from '../../attendance.js';
import { toast } from '../../ui.js';

const REPORT_TYPES = [['daily', 'Daily (one date)'], ['weekly', 'Weekly (week of date)'], ['prelim', 'Prelim'], ['midterm', 'Midterm'], ['prefinal', 'Pre Finals'], ['finals', 'Finals'], ['term', 'Whole term']];
const PERIODS = ['prelim', 'midterm', 'prefinal', 'finals'];   // each cfg.periodWeeks long

/** Start date of a term ('1st' or '2nd'). The 2nd term defaults to 20 weeks after the 1st. */
const semStart = sem => (sem === '2nd' ? (cfg.sem2Start || ymd(addDays(parse(cfg.termStart), 140))) : cfg.termStart);

function reportRange() {
  const t = ui.repType, ts = parse(semStart(ui.repSem)), w = cfg.periodWeeks * 7;
  if (t === 'daily') return { from: ui.repDate, to: ui.repDate };
  if (t === 'weekly') { const d = parse(ui.repDate); const mon = addDays(d, -((d.getDay() + 6) % 7)); return { from: ymd(mon), to: ymd(addDays(mon, 6)) }; }
  const p = PERIODS.indexOf(t);
  if (p >= 0) return { from: ymd(addDays(ts, p * w)), to: ymd(addDays(ts, (p + 1) * w - 1)) };
  return { from: ymd(ts), to: ymd(addDays(ts, 4 * w - 1)) };
}

function buildReport() {
  const { from, to } = reportRange();
  const codes = ui.repSubj === 'all' ? mine().map(s => s.code) : [ui.repSubj];
  const rows = S.students.slice().sort((a, b) => a.name.localeCompare(b.name)).map(st => {
    const x = stats(st.id, codes, from, to);
    // standing is based on whole-term absences in the worst subject
    const maxAbs = Math.max.apply(null, codes.map(c => stats(st.id, [c]).A).concat([0]));
    return { st, x, level: levelOf(maxAbs), maxAbs };
  });
  return { from, to, rows, codes };
}

function reportTitle(r) {
  const t = REPORT_TYPES.find(x => x[0] === ui.repType)[1].replace(/ \(.*\)/, '');
  const term = (ui.repType === 'daily' || ui.repType === 'weekly') ? '' : ` - ${ui.repSem} Term`;
  const range = r.from === r.to ? fmtDate(r.from, true) : fmtDate(r.from, true) + ' to ' + fmtDate(r.to, true);
  return `BSIT 2B${term} - ${ui.repSubj === 'all' ? 'All subjects' : ui.repSubj} - ${t} (${range})`;
}

const SORT_VAL = { id: r => r.st.id, name: r => r.st.name.toLowerCase(), P: r => r.x.P, L: r => r.x.L, A: r => r.x.A, E: r => r.x.E, pct: r => (r.x.total ? r.x.pct : -1), level: r => RANK[r.level] * 100 + r.maxAbs };
function sortRows(rows) {
  const k = ui.repSortK; if (!k) return rows;
  const f = SORT_VAL[k], d = ui.repSortDir;
  return rows.slice().sort((p, q) => { const a = f(p), b = f(q); return (a < b ? -1 : a > b ? 1 : p.st.name.localeCompare(q.st.name)) * d; });
}

const COLUMNS = [['id', 'Student ID'], ['name', 'Name'], ['P', 'Present', 1], ['L', 'Late', 1], ['A', 'Absent', 1], ['E', 'Excused', 1], ['pct', 'Attendance', 1], ['level', 'Standing']];
const headCell = ([k, label, num]) => {
  const sort = ui.repSortK === k ? (ui.repSortDir > 0 ? 'ascending' : 'descending') : 'none';
  return `<th class="sortable${num ? ' num' : ''}" data-act="repSort" data-k="${k}" tabindex="0" role="button" aria-sort="${sort}">${label}</th>`;
};

function bodyRow({ st, x, level, maxAbs }) {
  const standing = level === 'ok' ? `<span class="abs-ok stt"><b>Good</b><i>${maxAbs} abs</i></span>` : `<span class="abs-${level} stt"><b>${LEVEL_LABEL[level]}</b><i>${maxAbs} abs</i></span>`;
  const nums = [x.P, x.L, x.A, x.E, x.total ? x.pct + '%' : '-'].map(v => `<td class="num">${v}</td>`).join('');
  return `<tr class="${level === 'ok' ? '' : level}"><td>${esc(st.id)}</td><td>${esc(st.name)}</td>${nums}<td>${standing}</td></tr>`;
}

const selectOpt = (v, label, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${label}</option>`;

export function viewReports() {
  const r = buildReport();
  const bad = r.rows.filter(x => x.level !== 'ok').length;
  return `<section class="page">
      <div class="page-head no-print"><div><h1>Reports</h1><p>Summaries you can export or print.</p></div></div>
      <div class="card no-print"><div class="grid cols-4">
        <label class="field"><span class="lbl">School year &amp; term</span><select data-ui="repSem">${selectOpt('1st', '1st Term', ui.repSem)}${selectOpt('2nd', '2nd Term', ui.repSem)}</select></label>
        <label class="field"><span class="lbl">Subject</span><select data-ui="repSubj"><option value="all">All</option>${mine().map(s => `<option value="${esc(s.code)}" ${ui.repSubj === s.code ? 'selected' : ''}>${esc(s.code)}</option>`).join('')}</select></label>
        <label class="field"><span class="lbl">Report</span><select data-ui="repType">${REPORT_TYPES.map(([k, l]) => selectOpt(k, l, ui.repType)).join('')}</select></label>
        ${ui.repType === 'daily' || ui.repType === 'weekly' ? `<label class="field"><span class="lbl">Date</span><input type="date" data-ui="repDate" value="${ui.repDate}"></label>` : ''}
        <div class="row-flex" style="align-items:flex-end"><button class="btn" data-act="exportCsv">${ic('download')} CSV</button><button class="btn" data-act="print">${ic('print')} Print</button></div>
      </div></div>
      <div class="card">
        <h2 class="print-only" style="margin-bottom:6px">STI College Baliuag - Attendance Summary</h2>
        <div class="card-title"><div><h2 class="print-only">${esc(reportTitle(r))}</h2><small>${bad} student${bad === 1 ? '' : 's'} with a warning or FDA risk (based on whole-term absences)</small></div></div>
        <div class="table-wrap"><table class="tbl"><thead><tr>${COLUMNS.map(headCell).join('')}</tr></thead>
        <tbody>${sortRows(r.rows).map(bodyRow).join('')}</tbody></table></div>
        <p class="print-only" style="margin-top:10px;font-size:.8rem">Attendance % = (Present + Late) / (Present + Late + Absent). Excused absences are not counted against the student. FDA limit: ${cfg.maxAbs} absences per subject.</p>
      </div></section>`;
}

export function exportCsv() {
  const r = buildReport();
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [q(reportTitle(r)), ['Student ID', 'Name', 'Present', 'Late', 'Absent', 'Excused', 'Attendance %', 'Standing'].map(q).join(',')];
  sortRows(r.rows).forEach(({ st, x, level }) => lines.push([st.id, st.name, x.P, x.L, x.A, x.E, x.total ? x.pct : '', LEVEL_LABEL[level]].map(q).join(',')));
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });   // BOM so Excel reads UTF-8
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `AttendXPress_BSIT2B_${ui.repSubj}_${ui.repType}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('CSV downloaded.', 'ok');
}
