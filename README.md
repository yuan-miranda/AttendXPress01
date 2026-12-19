# AttendXPress

A student-friendly attendance app for **BSIT 2B, STI College Baliuag**: big buttons, plain words, made for phones first.
Plain HTML, CSS and JavaScript. No frameworks, no build step, no packages to install.

## Project overview

- **System title:** AttendXPress
- **Section and group:** BSIT 2B / stiers
- **Members:**
  - Allen Mencero
  - Jam Castro
  - Pia Miranda
  - Mark Razzel Cruz
  - Yuan Ezekiel Miranda
- **Tools and language:** HTML, CSS, JavaScript (frontend); Python 3.8+ (backend server with WebSocket live sync); VS Code / any text editor; modern web browser
- **Start here:** `server.py` (run the server, then open `http://localhost:3000`; `index.html` is the main page shell)
- **How to run:**
  1. Install Python 3.8 or newer.
  2. In this folder, run `python server.py`.
  3. Open `http://localhost:3000` on this computer (or `http://192.168.x.x:3000` on phones on the same Wi-Fi) and log in with a school email.
- **Main features:**
  - Role-based access for **Students**, **Instructors**, and **Admins**
  - Mobile-first simplified student check-in (QR code scan, 4-digit code, or attendance/excuse requests) and full view (home, subjects, attendance calendar/history, excuses)
  - Instructor attendance sheet (`P` / `L` / `A` / `E`), live QR attendance sessions with countdown, request approvals, and reports (CSV export / print)
  - Live sync across devices via WebSockets and automatic Late/Absent marking
- **Known limitations:**
  - Must be run through `server.py` (opening `index.html` directly or using a static server does not work)
  - Data is stored locally in JSON files (`data.json`, `auth.json`, `accounts.json`) rather than a database; editing them while the server is running will be overwritten from memory
  - Requires a host that supports persistent Python processes and WebSockets (not suitable for serverless platforms like Vercel)
  - No built-in HTTPS; requires a reverse proxy for production deployment

## Screenshots

Student, simplified view (the default on phones), light and dark:

<p>
  <img src="docs/screenshots/student-simple.png" alt="Simplified student view" width="260">
  <img src="docs/screenshots/student-simple-dark.png" alt="Simplified student view, dark mode" width="260">
</p>

Student, full view (home, subjects, attendance history):

<p>
  <img src="docs/screenshots/student-home.png" alt="Student home" width="260">
  <img src="docs/screenshots/student-subjects.png" alt="Student subjects" width="260">
  <img src="docs/screenshots/student-attendance.png" alt="Student attendance history" width="260">
</p>

Instructor attendance sheet:

<img src="docs/screenshots/instructor-sheet.png" alt="Instructor attendance sheet" width="760">

## How to run it

1. Install Python 3.8 or newer.
2. In this folder run:

   ```
   python server.py
   ```

3. Open `http://localhost:3000` on this computer. Phones on the same Wi-Fi open the `http://192.168.x.x:3000` address the server prints.

The server is the only source of truth. Every device shares the same data through it (live sync), and browsers keep no copy of the data. Data is saved in `data.json`, passwords in `auth.json`. **Stop the server with Ctrl+C before you edit or delete those files**, because the server rewrites them from memory.

Only `server.py` works: it checks logins and attendance codes and makes the automatic marks. A plain static server or double-clicking `index.html` does not work. Before putting it online, run it behind HTTPS on a host that can keep a Python process and websockets running (not Vercel serverless).

## How to use it

Log in with your school email (see Accounts). What you see depends on your account.

**Student**
- On a phone you get the simple view: one big button, a deck of subject cards (swipe or tap the sides), and one line that says what to do.
  - **Mark attendance** opens when a class has started. With a QR session open you type the 4-digit code or scan the QR; without one you can send an attendance request.
  - **Excuse** replaces it when you are marked Absent in a class that has started. **Admission slip** replaces it when you are marked Late.
  - It turns grey (Checked in / Excused / Request sent) when there is nothing left to do, and before the first class of the day.
- Full view (also on computers): Home, Subjects (attendance % and absences left per subject), Attendance (calendar and history), Excuses.

**Instructor**
- Overview: today's classes, class attendance rate, warnings and FDA risks.
- Attendance: pick a subject and date, tap P / L / A / E for each student (or press the keys). It opens only once the class has started; past days are locked. "Start QR attendance" shows a QR code and code with a countdown. "Finish & save" marks anyone left blank as Absent.
- Requests: approve (attendance request = Present, excuse = Excused) or decline.
- Reports: daily, weekly, prelim, midterm, pre finals, finals or whole term. Sort any column, export CSV or print.
- Class: subjects with any number of day + time slots, and the student list. Only the admin can add, edit or delete students and subjects.

**Admin**
- Everything an instructor can do for every subject, plus the Admin tab (list of accounts with a category filter, Sign out and Reset password) and, in Settings, the test clock and Reset demo data.

Warning (yellow) starts 1 absence below the limit; Critical / FDA risk (red) is at the limit (3 by default). Class settings live in `config.json` (term name, absence limit, late minutes, QR timer, grading period weeks, term start dates). Edit it and refresh. The Settings button has dark mode, font and Log out (the admin also gets the test clock and demo reset).

## Accounts

Everyone logs in with a school email: `lastname.xxxxxx@baliuag.sti.edu.ph`, where `xxxxxx` is the last 6 digits of the ID (instructors use the same pattern). The starting password is the same 6 digits (or the `password` field in `accounts.json`). The first login must pick a new password. Passwords are stored hashed (PBKDF2) in `auth.json` and are checked on the server; `accounts.json`, `data.json` and `auth.json` are never sent to browsers. Login tries are rate limited. The accounts live in `accounts.json` (`email`, `password`, `role` as `student`, `instructor` or `admin`, `id`, `name`). A student added in the Class tab can log in with the same pattern right away. An instructor only sees their own subjects, matched by the instructor name on each subject. An admin can reset a password (back to the starting one) or sign an account out.

## Folder structure

```
index.html            page shell (header, nav, main, modal, toasts)
server.py             static files, login, live sync (WebSocket), attendance codes, automatic marks; saves data.json and auth.json
config.json           class settings (see above)
css/                  loaded in this order (later files may override earlier ones)
  base.css            theme colors (light + dark), element defaults, utilities
  layout.css          top bar, side/bottom navigation, page wrapper, page entrance
  components.css      cards, buttons, form fields, badges, notices, lists, tables, modal, toasts
  student.css         attendance button, subject cards, calendar
  simple.css          simple phone view and the subject deck
  instructor.css      attendance sheet, roster, QR session, class page, schedule editor
  motion.css          transitions, hover/press feedback, keyframes, reduced motion
  print.css           printed reports
js/
  main.js             entry point: loads state, page-wide event handlers, starts clock and sync
  state.js            the data (S, filled by the server), this device's student (me), role, ui state, save
  config.js           loads config.json (with defaults)
  font.js             font choice (Settings > Font), fonts declared in css/fonts.css
  time.js             the app clock: real time, or the "Pretend it is" test time from Settings
  accounts.js         login, token and admin calls to the server
  seed.js             sample data for a fresh start / "Reset demo data"
  sync.js             live sync with server.py (diff + patch) and attendance requests
  attendance.js       records, counts, absence levels, requests, setMark
  checkin.js          studentDay(): what the student's big button shows today; doCheckIn()
  schedule.js         subject time slots (several per subject, per day)
  render.js           navigation and view routing: render()
  deck.js             the stacked subject cards
  qr.js               QR code SVG with the STI logo
  ui.js               toasts, modal, confirm dialog, dismissible notices
  clock.js            header clock and QR countdowns
  utils.js, icons.js  small helpers and the SVG icons
  views/student/      simple, home, subjects, history, excuses (+ shared pieces)
  views/instructor/   overview, sheet, roster, requests, reports, class
  views/              login, admin
  modals/             attendance / request / excuse / QR scan, subject editor, settings
  actions/            click actions (data-act) and form handlers (data-form), by feature
vendor/               open-source libraries: qrcode-generator (MIT) and jsQR (QR scanning fallback)
assets/               STI logo (QR code) and the bundled fonts
docs/screenshots/     images used in this README
```

### How the code fits together

- Every screen is a function that returns HTML (`views/`). `render()` picks the screen and draws it.
- Buttons have `data-act="name"` and forms have `data-form="name"`. `main.js` sends every click and submit to the matching function in `actions/`.
- Data changes go through `save()`, which sends the change to the server. The server checks who may change what and passes it on to the other devices. The browser only stores the login token and the dark-mode flag.
- To add a screen: write a `viewX()` in `views/`, add it to `NAV` and `VIEWS` in `render.js`. To add a button: give it `data-act="doX"` and add `doX` to an `actions/` file.

## Data

Saved in `data.json` by the server:

- `records['2026-12-14|RIZAL'] = { studentId: { s: 'P' | 'L' | 'A' | 'E', n: 'note', auto: 1 } }` (`auto` marks an automatic Late or Absent)
- `subjects[]`: `{ code, name, instructor, room, color, slots: [{ d: 0-6, start: 'HH:MM', end: 'HH:MM' }] }`
- `excuses[]`: excuse and attendance requests (`kind: 'checkin'`), with `status` pending / approved / declined. An absence can be excused once: pending, approved and declined requests all use it up (a declined attendance request does not).
- `sessions[]`: open QR attendances; `autoQr`: automatic sessions already opened today; `settings` (dark mode, test clock)

The sample data (Settings > Reset demo data, admin only) is 3 students and the 8 subjects of the 2026-2027 1st Term with their real schedule, plus about 6 weeks of sample attendance. The server uses `utcOffsetHours` from `config.json` (default 8) for the automatic marks.
