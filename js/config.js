/* Class settings read from config.json (term label, FDA limit, late and QR minutes, grading periods,
   term start dates). Edit that file and reload; the defaults below are used if it can't be loaded. */
const DEFAULTS = { term: '2026-2027 1st Term', maxAbs: 3, lateMin: 15, sessionMin: 10, autoQrMin: 15, periodWeeks: 4, termStart: '2026-11-02', sem2Start: '2027-03-22' };

async function readConfig() {
  try {
    const r = await fetch('config.json', { cache: 'no-cache' });
    return r.ok ? await r.json() : {};
  } catch { return {}; }
}

export const cfg = Object.assign({}, DEFAULTS, await readConfig());
