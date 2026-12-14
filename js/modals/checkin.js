/* Student modals: mark attendance with a code or QR scan, request an attendance, and request an excuse.
   Phones in the simple view get compact versions of each. */
import { $, esc, fmtDate, todayStr, toMin, nowMinutes } from '../utils.js';
import { ic } from '../icons.js';
import { me, isSimple } from '../state.js';
import { nowDate } from '../time.js';
import { entriesOn } from '../schedule.js';
import { activeSessions, excusable } from '../attendance.js';
import { doCheckIn } from '../checkin.js';
import { toast, openModal, closeModal, modalHead, onModalClose } from '../ui.js';
import { render } from '../render.js';

const needStudent = () => { if (!me) { toast('Pick your name first.'); return true; } return false; };

/* ---- excuse ---- */
export function openExcuse(code, date) {
  if (needStudent()) return;
  const list = excusable(me).filter(a => a.date === todayStr());   // the home button is for today's absences; older ones are on the Excuses page
  if (!list.length) { toast('No absences today to excuse. Older ones are on the Excuses page.'); return; }
  openModal(`${modalHead('Request excuse')}
      <form data-form="excuse" class="stack">
        <select name="ab" aria-label="Absence" required>${list.map(a => `<option value="${esc(a.code)}|${a.date}"${a.code === code && a.date === date ? ' selected' : ''}>${esc(fmtDate(a.date))} - ${esc(a.code)}</option>`).join('')}</select>
        <textarea name="reason" required maxlength="300" aria-label="Reason" placeholder="Reason, e.g. I was sick and went to the clinic."></textarea>
        <label class="row-flex"><input type="checkbox" name="doc"> <span>I will submit a medical certificate or letter</span></label>
        <button class="btn primary sv-submit" type="submit">Send request</button>
      </form>`);
}

/* ---- attendance request (no session open) ---- */
function openCheckinRequest(msg) {
  if (needStudent()) return;
  const today = todayStr(), nowMin = nowMinutes();
  const subs = entriesOn(nowDate().getDay()).filter(e => toMin(e.start) <= nowMin && nowMin < toMin(e.end));   // only the class happening now
  if (!subs.length) { toast('No class is happening right now.'); return; }
  const options = subs.map(s => `<option value="${esc(s.code)}">${esc(s.code)} - ${esc(s.name)}</option>`).join('');
  const intro = text => `<p class="${msg ? '' : 'muted'}" style="${msg ? 'color:var(--a)' : ''}">${esc(msg || text)}</p>`;
  if (isSimple()) {
    openModal(`${modalHead('Request attendance')}
      <form data-form="checkinReq" class="stack">
        ${intro('No attendance is open. Ask your instructor to check you in.')}
        <select name="subject" aria-label="Class" required>${options}</select>
        <input type="text" name="note" maxlength="120" aria-label="Note" placeholder="Note (optional)">
        <button class="btn primary" type="submit">Send request</button>
      </form>`);
    return;
  }
  openModal(`${modalHead('Request to mark attendance')}
      <form data-form="checkinReq" class="stack">
        ${intro('No attendance is open right now. Send a request and your instructor can check you in.')}
        <label class="field"><span class="lbl">Class</span><select name="subject" required>${options}</select></label>
        <label class="field"><span class="lbl">Date</span><input type="text" value="${esc(fmtDate(today, true))}" readonly></label>
        <label class="field"><span class="lbl">Note (optional)</span><input type="text" name="note" maxlength="120" placeholder="Example: My phone could not scan the code."></label>
        <div class="actions"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Send request</button></div>
      </form>`);
}

/* ---- mark attendance with a code ---- */
const fmtCode = v => { const d = String(v || '').replace(/\D/g, '').slice(0, 4); return d.length > 2 ? d.slice(0, 2) + ' ' + d.slice(2) : d; };
// grey "00 00" placeholder behind the typed digits
const ghostFor = v => {
  const d = String(v || '').replace(/\D/g, '');
  return [0, 1, 2, 3].map(i => (i === 2 ? '<i class="sp"></i>' : '') + `<i class="${i < d.length ? '' : 'e'}${i === d.length ? ' cur' : ''}">${i < d.length ? d[i] : '0'}</i>`).join('');
};
const codeInput = v => `<span class="code-inner"><span class="code-ghost" aria-hidden="true">${ghostFor(v)}</span><input type="text" name="code" inputmode="numeric" autocomplete="off" maxlength="5" value="${esc(v)}" required></span>`;

/** Opens the code modal, or the request modal when no session is open. prefill comes from a QR link. */
export function openCheckin(prefill, msg) {
  if (needStudent()) return;
  if (!activeSessions().length) { openCheckinRequest(msg); return; }
  const v = fmtCode(prefill || '');
  if (isSimple()) {
    openModal(`${modalHead('Mark attendance')}
      <form data-form="checkin" class="stack">
        <label class="field"><span class="lbl">4-digit code (shown by your instructor) or scan QR</span>
          <div class="code-wrap sv-code">${codeInput(v)}<button type="button" class="scan-ic" data-act="scan" aria-label="Scan QR code">${ic('scanqr')}</button></div>
        </label>
        <p id="ciMsg" class="muted" role="alert"></p>
        <button class="btn primary sv-submit" type="submit">Mark attendance</button>
      </form>`);
  } else {
    openModal(`${modalHead('Mark attendance')}
      <form data-form="checkin" class="stack">
        <label class="field"><span class="lbl">4-digit class code (shown by your instructor)</span>
          <div class="code-wrap">${codeInput(v)}</div>
        </label>
        <p id="ciMsg" class="muted" role="alert">You can also scan the QR code on the board.</p>
        <div class="actions"><button type="button" class="btn" data-act="scan">${ic('camera')} Scan QR</button><button class="btn primary" type="submit">Mark attendance</button></div>
      </form>`);
  }
  const input = $('.code-wrap input'), ghost = $('.code-ghost');
  if (input && ghost) input.addEventListener('input', () => { input.value = fmtCode(input.value); ghost.innerHTML = ghostFor(input.value); });
}

/** Success closes the modal (the button turns into MARKED); errors reopen it with the message. */
export function showCheckInResult(res, code) {
  if (res.ok) { closeModal(); render(); return; }
  openCheckin(code, res.msg);
  const m = $('#ciMsg'); if (m) { m.textContent = res.msg; m.style.color = 'var(--a)'; }
}

/* ---- QR scan: BarcodeDetector where available, jsQR (vendor/jsqr.js) otherwise ---- */
export async function openScan() {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
    toast('This browser cannot scan here. Use your phone camera app on the QR, or type the code.'); return;
  }
  openModal(`${modalHead('Scan the QR code')}<video id="scanVid" playsinline muted></video>
      <p id="scanMsg" class="muted">Point your camera at the QR code on the board.</p>
      <div class="actions"><button class="btn" data-act="closeModal">Cancel</button></div>`);
  let stream = null, stop = false;
  const cleanup = () => { stop = true; if (stream) stream.getTracks().forEach(t => t.stop()); };
  onModalClose(cleanup);
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const v = $('#scanVid'); if (!v) { cleanup(); return; }
    v.srcObject = stream; await v.play();
    const det = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    const loop = async () => {
      if (stop) return;
      try {
        let vals = [];
        if (det) vals = (await det.detect(v)).map(c => c.rawValue);
        else if (window.jsQR && v.videoWidth) {
          const w = Math.min(640, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth);
          cv.width = w; cv.height = h; cx.drawImage(v, 0, 0, w, h);
          const r = window.jsQR(cx.getImageData(0, 0, w, h).data, w, h); if (r) vals = [r.data];
        }
        for (const raw of vals) {
          const m = /[?&]code=(\d{4})/.exec(raw) || /^(\d{4})$/.exec(raw);   // an attendance link or a bare code
          if (m) { closeModal(); showCheckInResult(await doCheckIn(m[1]), m[1]); return; }
        }
      } catch { /* keep trying */ }
      setTimeout(loop, 250);
    };
    loop();
  } catch {
    const msg = $('#scanMsg'); if (msg) msg.textContent = 'Could not open the camera. You can type the code instead.';
  }
}
