/* QR code for an attendance session: an SVG with square eyes and the STI logo in a cleared center.
   Uses the qrcode-generator library (vendor/qrcode.js) with high error correction so the logo still scans. */
import { sync } from './sync.js';

/** Link that opens the app with the code filled in. On localhost, use the LAN address so phones can reach it. */
export function checkinUrl(code) {
  let base = location.href.split('#')[0].split('?')[0];
  if (sync.on && sync.lan.length && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) base = sync.lan[0] + location.pathname;
  return `${base}?code=${code}`;
}

export function qrSvg(text) {
  try {
    const q = window.qrcode(0, 'H'); q.addData(text); q.make();
    const n = q.getModuleCount(), Q = 4, T = n + Q * 2, mid = T / 2;
    // logo hole: about 27% of the width, centered on whole modules, with a 1-module margin
    const m = 1, ar = 0.596;
    let cw = Math.round(n * 0.27) + 2 * m; if ((n - cw) % 2) cw++;
    const lw = cw - 2 * m, lh = lw * ar;
    let ch = Math.ceil(lh) + 2 * m; if ((n - ch) % 2) ch++;
    const c0 = (n - cw) / 2, r0 = (n - ch) / 2;
    const lx = mid - lw / 2, ly = mid - lh / 2;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (c >= c0 && c < c0 + cw && r >= r0 && r < r0 + ch) continue;           // logo hole
      if ((r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7)) continue;   // eyes are drawn separately
      if (q.isDark(r, c)) d += `<rect x="${c + Q}" y="${r + Q}" width="1" height="1"/>`;
    }
    const eye = (x, y) => `<rect x="${x + Q}" y="${y + Q}" width="7" height="7" rx="0" fill="#000"/><rect x="${x + Q + 1}" y="${y + Q + 1}" width="5" height="5" rx="0" fill="#fff"/><rect x="${x + Q + 2}" y="${y + Q + 2}" width="3" height="3" rx="0" fill="#000"/>`;
    const eyes = eye(0, 0) + eye(n - 7, 0) + eye(0, n - 7);
    return `<svg viewBox="${Q - 1} ${Q - 1} ${n + 2} ${n + 2}" shape-rendering="crispEdges"><rect x="0" y="0" width="${T}" height="${T}" fill="#fff"/><g fill="#000">${d}</g>${eyes}`
      + `<image href="assets/sti-logo.png" x="${lx}" y="${ly}" width="${lw}" height="${lh}" preserveAspectRatio="xMidYMid meet" shape-rendering="geometricPrecision"/></svg>`;
  } catch { return '<p class="muted">QR unavailable</p>'; }
}
