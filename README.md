# AttendXPress

A student-friendly attendance app for **BSIT 2B, STI College Baliuag**: big buttons, plain words, made for phones first.
Plain HTML, CSS and JavaScript. No frameworks, no build step, no packages to install.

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

Every device shares the same data through the server (live sync). Data is saved in `data.json`; delete it to start fresh. Stop the server with Ctrl+C.

Any other static server also works (for example `python -m http.server`), but then each browser keeps its own data and there is no live sync.
Double-clicking `index.html` does **not** work: browsers do not load JavaScript modules from `file://` pages, and the page says so.

## How to use it

Use the **Student / Instructor** switch at the top (demo only, there is no login).

**Student**
- First time: pick your name. This device remembers it.
- On a phone you get the simple view: one big button, a deck of subject cards (swipe or tap the sides), and one line that says what to do.
  - **Check in** opens when a class has started. With a QR session open you type the 4-digit code or scan the QR; without one you can send a check-in request.
  - **Excuse** replaces it when you are marked Absent in a class that has started. **Admission slip** replaces it when you are marked Late.
  - It turns grey (Checked in / Excused / Request sent) when there is nothing left to do, and before the first class of the day.
- Full view (also on computers): Home, Subjects (attendance % and absences left per subject), Attendance (calendar and history), Excuses.

**Instructor**
- Overview: today's classes, class attendance rate, warnings and FDA risks.
- Attendance: pick a subject and date, tap P / L / A / E for each student (or press the keys). It opens only once the class has started; past days are locked. "Start QR check-in" shows a QR code and code with a countdown. "Finish & save" marks anyone left blank as Absent.
- Requests: approve (check-in request = Present, excuse = Excused) or decline.
- Reports: daily, weekly, prelim, midterm, pre finals, finals or whole term. Sort any column, export CSV or print.
- Class: subjects with any number of day + time slots, and the student list.

Warning (yellow) starts 1 absence below the limit; Critical / FDA risk (red) is at the limit (3 by default). Class settings live in `config.json` (term name, absence limit, late minutes, QR timer, grading period weeks, term start dates). Edit it and refresh. The Settings button (sliders icon) only has dark mode, view/student switching and demo reset.

## Accounts

Everyone logs in with a school email: `lastname.xxxxxx@baliuag.sti.edu.ph`, where `xxxxxx` is the last 6 digits of the ID (instructors use the same pattern). The password starts as the same 6 digits. It is stored as plain text, which is fine for a demo and not for production. The accounts live in `accounts.json` (`email`, `password`, `role` as `student` or `instructor`, `id`, `name`). A student added in the Class tab can log in with the same pattern right away. A student sees the student side. An instructor only sees their own subjects, matched by the instructor name on each subject.

## Folder structure

```
index.html            page shell (header, nav, main, modal, toasts)
server.py             static file server + live sync (WebSocket), saves data.json
config.json           class settings (see above)
css/                  loaded in this order (later files may override earlier ones)
  base.css            theme colors (light + dark), element defaults, utilities
  layout.css          top bar, side/bottom navigation, page wrapper, page entrance
  components.css      cards, buttons, form fields, badges, notices, lists, tables, modal, toasts
  student.css         check-in button, subject cards, calendar
  simple.css          simple phone view and the subject deck
  instructor.css      attendance sheet, roster, QR session, class page, schedule editor
  motion.css          transitions, hover/press feedback, keyframes, reduced motion
  print.css           printed reports
js/
  main.js             entry point: loads state, page-wide event handlers, starts clock and sync
  state.js            the data (S), this device's student (me), role, ui state, load/save, migrations
  config.js           loads config.json (with defaults)
  font.js             font choice (Settings > Font), fonts declared in css/fonts.css
  time.js             the app clock: real time, or the "Pretend it is" test time from Settings
  auto.js             automatic Late (15 min after the subject starts) and Absent (after it ends) marks
  seed.js             sample data for a fresh start / "Reset demo data"
  sync.js             live sync with server.py (diff + patch), and between tabs
  attendance.js       records, counts, absence levels, requests, setMark
  checkin.js          studentDay(): what the student's big button shows today; doCheckIn()
  schedule.js         subject time slots (several per subject, per day)
  render.js           navigation and view routing: render()
  deck.js             the stacked subject cards
  qr.js               QR code SVG with the STI logo
  ui.js               toasts, modal, confirm dialog, dismissible notices
  clock.js            header clock and QR countdowns
  utils.js, icons.js  small helpers and the SVG icons
  views/student/      pick, simple, home, subjects, history, excuses (+ shared pieces)
  views/instructor/   overview, sheet, roster, requests, reports, class
  modals/             check-in / request / excuse / QR scan, subject editor, settings
  actions/            click actions (data-act) and form handlers (data-form), by feature
vendor/               open-source libraries: qrcode-generator (MIT) and jsQR (QR scanning fallback)
assets/               STI logo (QR code) and the bundled fonts
docs/screenshots/     images used in this README
```

### How the code fits together

- Every screen is a function that returns HTML (`views/`). `render()` picks the screen and draws it.
- Buttons have `data-act="name"` and forms have `data-form="name"`. `main.js` sends every click and submit to the matching function in `actions/`.
- Data changes go through `save()`, which stores to `localStorage` (`attendxpress.v1`) and sends the change to the other devices.
- To add a screen: write a `viewX()` in `views/`, add it to `NAV` and `VIEWS` in `render.js`. To add a button: give it `data-act="doX"` and add `doX` to an `actions/` file.

## Data

Saved in `localStorage` under `attendxpress.v1`, and in `data.json` when using the server:

- `records['2026-12-14|RIZAL'] = { studentId: { s: 'P' | 'L' | 'A' | 'E', n: 'note' } }`
- `subjects[]`: `{ code, name, instructor, room, color, slots: [{ d: 0-6, start: 'HH:MM', end: 'HH:MM' }] }`
- `excuses[]`: excuse and check-in requests (`kind: 'checkin'`), with `status` pending / approved / declined
- `sessions[]`: open QR check-ins; `saved`: sheets finished with "Finish & save"; `settings` (dark mode only)

The sample data is 3 students and the 8 subjects of the 2026-2027 1st Term with their real schedule, plus about 6 weeks of sample attendance. Old saved data is upgraded automatically on load.
