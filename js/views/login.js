/* Login: students and instructors log in with their school email. */
import { esc } from '../utils.js';
import { ic } from '../icons.js';
import { DOMAIN } from '../accounts.js';

const pwField = (name, label, auto) => `<label class="field"><span class="lbl">${label}</span>
          <span class="pw-wrap"><input type="password" name="${name}" required autocomplete="${auto}">
            <button type="button" class="pw-eye" data-act="togglePw" aria-label="Show password" title="Show password">${ic('eye')}</button></span></label>`;

/** First login with the starting password: choose a new one before going on. */
export function viewNewPassword() {
  return `<section class="page login-page"><div class="card stack login-card">
      <h1>Set a new password</h1>
      <p class="muted">Your starting password is just your ID digits, so pick one of your own. At least 6 characters.</p>
      <form data-form="newPassword" class="stack" autocomplete="off">
        ${pwField('pw1', 'New password', 'new-password')}
        ${pwField('pw2', 'Type it again', 'new-password')}
        <p id="loginMsg" class="login-msg" role="alert"></p>
        <button class="btn primary big" type="submit">Save password</button>
        <button type="button" class="link-btn" data-act="logout">Use a different account</button>
      </form></div></section>`;
}

export function viewLogin() {
  return `<section class="page login-page"><div class="card stack login-card">
      <h1>Log in</h1>
      <p class="muted">Log in with your STI email. Your password is the last 6 digits of your ID at first.</p>
      <form data-form="login" class="stack" autocomplete="on">
        <label class="field"><span class="lbl">School email</span>
          <input type="text" name="email" required autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="${esc('lastname.123456@' + DOMAIN)}"></label>
        <label class="field"><span class="lbl">Password</span>
          <span class="pw-wrap"><input type="password" name="password" required autocomplete="current-password">
            <button type="button" class="pw-eye" data-act="togglePw" aria-label="Show password" title="Show password">${ic('eye')}</button></span></label>
        <p id="loginMsg" class="login-msg" role="alert"></p>
        <button class="btn primary big" type="submit">Log in</button>
      </form></div></section>`;
}
