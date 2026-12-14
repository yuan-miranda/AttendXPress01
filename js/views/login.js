/* Login: students and instructors sign in with their school email. */
import { esc } from '../utils.js';
import { DOMAIN } from '../accounts.js';

export function viewLogin() {
  return `<section class="page login-page"><div class="card stack login-card">
      <h1>Sign in</h1>
      <p class="muted">Use your school email: your last name, a dot, then the last 6 digits of your ID.</p>
      <form data-form="login" class="stack" autocomplete="on">
        <label class="field"><span class="lbl">School email</span>
          <input type="text" name="email" required autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="${esc('lastname.123456@' + DOMAIN)}"></label>
        <p id="loginMsg" class="login-msg" role="alert"></p>
        <button class="btn primary big" type="submit">Sign in</button>
      </form></div></section>`;
}
