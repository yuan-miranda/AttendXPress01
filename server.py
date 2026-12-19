"""AttendXPress server. Python 3.8+, no packages needed.
Run:  python server.py        then open  http://localhost:3000

The server is the only source of truth:
  - data.json     the class data (students, subjects, records, sessions, excuses). Browsers keep no copy.
  - accounts.json who can log in (never sent to browsers). Starting password = the "password" field, else the last 6 ID digits.
  - auth.json     hashed passwords people chose and login tokens (never sent to browsers).
Browsers log in over /api/login, then open the websocket with their token. Attendance codes are checked here,
and automatic Late/Absent marks and automatic QR sessions are made here.
Put it behind HTTPS (a reverse proxy or your host) before using it on the internet."""
import asyncio, base64, hashlib, hmac, json, os, re, secrets, socket, struct, time
from datetime import datetime, timedelta, timezone
from urllib.parse import unquote

PORT = int(os.environ.get('PORT', 3000))
DIR = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(DIR, 'data.json')
AUTH = os.path.join(DIR, 'auth.json')
ACCOUNTS = os.path.join(DIR, 'accounts.json')
CONFIG = os.path.join(DIR, 'config.json')
ROOT_FILES = {'index.html', 'README.md', 'config.json'}   # accounts.json, data.json, auth.json are never served
PUBLIC_DIRS = ('js/', 'css/', 'vendor/', 'assets/')
TYPES = {'.png': 'image/png', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2'}
GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
TOKEN_DAYS = 30
STATUS_LABEL = {'P': 'Present', 'L': 'Late', 'A': 'Absent', 'E': 'Excused'}


# ---------- storage ----------
def load_json(path, default):
    try:
        with open(path, encoding='utf8') as f:
            return json.load(f)
    except Exception:
        return default


def write_json(path, obj):
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf8') as f:
        json.dump(obj, f)
    os.replace(tmp, path)


def empty_state():
    return {'v': 1, 'settings': {}, 'students': [], 'subjects': [], 'records': {}, 'sessions': [], 'excuses': []}


state = load_json(DATA, None)
if not isinstance(state, dict):
    state = empty_state()
    print('No data.json yet: starting empty. An instructor can use Settings > Reset demo data for sample data.')
if 'passwords' in state:   # older versions kept passwords inside the shared data: drop them, everyone sets a new one
    state.pop('passwords', None)
    write_json(DATA, state)
for k, v in (('settings', {}), ('students', []), ('subjects', []), ('records', {}), ('sessions', []), ('excuses', [])):
    state.setdefault(k, v)

auth = load_json(AUTH, {})
auth.setdefault('passwords', {})   # email -> "salt$hash"
auth.setdefault('plain', {})       # email -> the password as typed (testing only, so the admin can see it)
auth.setdefault('tokens', {})      # sha256(token) -> { email, exp }

clients = {}   # writer -> signed-in account (only after a valid hello)
save_handle = None
fails = {}     # (ip, email) -> times of recent wrong passwords


def save_auth():
    write_json(AUTH, auth)


def persist():
    global save_handle
    loop = asyncio.get_event_loop()
    if save_handle:
        save_handle.cancel()

    def write():
        try:
            write_json(DATA, state)
        except Exception as e:
            print('Could not write data.json:', e)
    save_handle = loop.call_later(0.4, write)


# ---------- accounts and passwords ----------
def domain():
    return load_json(ACCOUNTS, {}).get('domain') or 'baliuag.sti.edu.ph'


def last_name(name):
    name = str(name or '')
    n = name.split(',')[0] if ',' in name else (name.strip().split() or [''])[-1]
    return re.sub(r'[^a-z]', '', n.lower())


def email_for(name, sid):
    return '%s.%s@%s' % (last_name(name), re.sub(r'\D', '', str(sid))[-6:], domain())


def find_account(email):
    e = str(email or '').strip().lower()
    if not e:
        return None
    for a in load_json(ACCOUNTS, {}).get('accounts', []):
        if str(a.get('email', '')).lower() == e:
            return {'email': e, 'role': a.get('role', 'student'), 'id': str(a['id']), 'name': a.get('name', ''),
                    'default': str(a['password']) if 'password' in a else str(a['id'])[-6:]}
    for s in state.get('students', []):   # students added in the Class tab can log in right away
        if email_for(s.get('name'), s.get('id')) == e:
            return {'email': e, 'role': 'student', 'id': str(s['id']), 'name': s['name'], 'default': str(s['id'])[-6:]}
    return None


def public(acc):
    return {'email': acc['email'], 'role': acc['role'], 'id': acc['id'], 'name': acc['name'], 'mustChange': acc['email'] not in auth['passwords']}


def hash_pw(pw, salt=None):
    salt = salt or secrets.token_hex(16)
    return salt + '$' + hashlib.pbkdf2_hmac('sha256', pw.encode('utf8'), bytes.fromhex(salt), 200000).hex()


def verify(acc, pw):
    stored = auth['passwords'].get(acc['email'])
    if stored:
        return hmac.compare_digest(hash_pw(pw, stored.split('$', 1)[0]).encode(), stored.encode())
    return hmac.compare_digest(acc['default'].encode('utf8'), pw.encode('utf8'))


def new_token(email):
    tok = secrets.token_urlsafe(32)
    now = time.time()
    auth['tokens'] = {h: t for h, t in auth['tokens'].items() if t['exp'] > now}
    auth['tokens'][hashlib.sha256(tok.encode()).hexdigest()] = {'email': email, 'exp': now + TOKEN_DAYS * 86400}
    save_auth()
    return tok


def account_for_token(tok):
    if not tok or not isinstance(tok, str):
        return None
    t = auth['tokens'].get(hashlib.sha256(tok.encode()).hexdigest())
    if not t or t['exp'] < time.time():
        return None
    return find_account(t['email'])


# ---------- time, schedule and automatic marks (same rules the app used to run in the browser) ----------
def cfg():
    return load_json(CONFIG, {})


def tz():
    return timezone(timedelta(hours=cfg().get('utcOffsetHours', 8)))   # Philippines, no daylight saving


def now_ms():
    return int(time.time() * 1000) + int(state.get('settings', {}).get('timeOffset') or 0)


def to_min(t):
    h, m = str(t).split(':')
    return int(h) * 60 + int(m)


def slots_of(s):
    if s.get('slots'):
        return s['slots']
    return [{'d': d, 'start': s.get('start'), 'end': s.get('end')} for d in s.get('days', [])]


def midnight_ms(dt):
    return datetime(dt.year, dt.month, dt.day, tzinfo=dt.tzinfo).timestamp() * 1000


def session_code():
    used = {s.get('code') for s in state['sessions']}
    while True:
        code = '%d0%02d' % (1 + secrets.randbelow(9), secrets.randbelow(100))
        if code not in used:
            return code


def auto_mark():
    """Automatic QR sessions, and Late then Absent marks for today's classes. Returns True if anything changed."""
    c = cfg()
    late_min, qr_min = c.get('lateMin', 15), c.get('autoQrMin', 15)
    now = now_ms()
    dt = datetime.fromtimestamp(now / 1000, tz())
    today, now_min, wd = dt.strftime('%Y-%m-%d'), dt.hour * 60 + dt.minute, (dt.weekday() + 1) % 7
    spans = {}
    for sb in state['subjects']:
        for sl in slots_of(sb):
            if sl.get('d') == wd:
                s, f = to_min(sl['start']), to_min(sl['end'])
                cur = spans.get(sb['code'])
                spans[sb['code']] = {'s': min(cur['s'], s), 'f': max(cur['f'], f)} if cur else {'s': s, 'f': f}
    changed = False
    keep = [x for x in state['sessions'] if x.get('date', '') >= today]   # drop sessions of earlier days
    if len(keep) != len(state['sessions']):
        state['sessions'] = keep
        changed = True
    mid = midnight_ms(dt)
    for code, sp in spans.items():
        k = '%s|%s' % (today, code)
        start_ms = mid + sp['s'] * 60000
        auto = '%s|%s' % (today, code)
        if (now_min >= sp['s'] and now < start_ms + qr_min * 60000 and not state.get('autoQr', {}).get(auto)
                and not any(x['subject'] == code and x['date'] == today and x['expiresAt'] > now for x in state['sessions'])):
            state['sessions'].append({'id': secrets.token_hex(4), 'code': session_code(), 'subject': code, 'date': today, 'startedAt': start_ms,
                                      'expiresAt': min(start_ms + qr_min * 60000, mid + sp['f'] * 60000)})
            state.setdefault('autoQr', {})[auto] = 1
            changed = True
        want = 'A' if now_min >= sp['f'] else 'L' if now_min - sp['s'] >= late_min else None
        if not want:
            continue
        for st in state['students']:
            cur = state['records'].get(k, {}).get(st['id'])
            if cur and cur.get('s') and not cur.get('auto'):
                continue   # a person already marked this student
            if cur and cur.get('auto') and cur.get('s') == want:
                continue
            state['records'].setdefault(k, {})[st['id']] = dict(cur or {}, s=want, auto=1)
            changed = True
    return changed


def is_late(sess):
    sb = next((s for s in state['subjects'] if s['code'] == sess['subject']), None)
    d = datetime.strptime(sess['date'], '%Y-%m-%d')
    wd = (d.weekday() + 1) % 7
    dt = datetime.fromtimestamp(now_ms() / 1000, tz())
    now_min = dt.hour * 60 + dt.minute
    starts = sorted((to_min(x['start']) for x in slots_of(sb) if x.get('d') == wd and to_min(x['start']) <= now_min), reverse=True) if sb else []
    if starts:
        return now_min - starts[0] >= cfg().get('lateMin', 15)
    return (now_ms() - sess['startedAt']) / 60000 > cfg().get('lateMin', 15)


def do_checkin(acc, raw):
    """A student checks in with a 4-digit session code. The code is checked here, never in the browser."""
    if acc['role'] != 'student' or not any(s['id'] == acc['id'] for s in state['students']):
        return {'ok': False, 'msg': 'Only students on the class list can mark attendance.'}, []
    code = re.sub(r'\D', '', str(raw or ''))
    if len(code) != 4:
        return {'ok': False, 'msg': 'Please enter all 4 digits.'}, []
    now = now_ms()
    sess = next((s for s in state['sessions'] if s['startedAt'] <= now < s['expiresAt'] and s.get('code') == code), None)
    if not sess:
        return {'ok': False, 'msg': 'That code is not valid or has already closed. Ask your instructor.'}, []
    k = '%s|%s' % (sess['date'], sess['subject'])
    prev = state['records'].get(k, {}).get(acc['id'])
    if prev and prev.get('s') and prev['s'] != 'A' and not prev.get('auto'):
        return {'ok': False, 'msg': 'You are already marked %s for %s.' % (STATUS_LABEL.get(prev['s'], prev['s']), sess['subject'])}, []
    s = 'L' if is_late(sess) else 'P'
    dt = datetime.fromtimestamp(now / 1000, tz())
    rec = {'s': s, 'n': 'Self attendance %d:%02d %s' % ((dt.hour + 11) % 12 + 1, dt.minute, 'pm' if dt.hour >= 12 else 'am')}
    op = {'p': ['records', k, acc['id']], 'v': rec}
    apply_ops(state, [op])
    return {'ok': True, 's': s}, [op]


# ---------- patches (same logic as the browser's sync.js) ----------
def step(cur, seg):
    if isinstance(seg, dict):
        if not isinstance(cur, list):
            return None
        k = next(iter(seg))
        return next((e for e in cur if isinstance(e, dict) and e.get(k) == seg[k]), None)
    if isinstance(cur, dict):
        return cur.get(seg)
    return None


def apply_ops(root, ops):
    for op in ops:
        p = op['p']
        cur, ok = root, True
        for seg in p[:-1]:
            nx = step(cur, seg)
            if nx is None:
                if isinstance(seg, str) and isinstance(cur, dict) and not op.get('d'):
                    nx = cur[seg] = {}
                else:
                    ok = False
                    break
            cur = nx
        if not ok or cur is None:
            continue
        last = p[-1]
        if isinstance(last, dict):
            if not isinstance(cur, list):
                continue
            k = next(iter(last))
            i = next((i for i, e in enumerate(cur) if isinstance(e, dict) and e.get(k) == last[k]), -1)
            if op.get('d'):
                if i >= 0:
                    cur.pop(i)
            elif i >= 0:
                cur[i] = op['v']
            else:
                cur.append(op['v'])
        elif isinstance(cur, dict):
            if op.get('d'):
                cur.pop(last, None)
            else:
                cur[last] = op['v']


EXCUSE_KEYS = {'id', 'kind', 'sid', 'subject', 'date', 'reason', 'hasDoc', 'status', 'createdAt'}


def op_allowed(op, acc):
    """Instructors may change the class data. Students may only send their own excuse and attendance requests
    (and mark their own decisions as seen); marks and sessions are made by the server or by instructors."""
    p = op.get('p') if isinstance(op, dict) else None
    if not isinstance(p, list) or not p or p[0] == 'passwords':
        return False
    if acc['role'] == 'admin':
        return True
    if acc['role'] == 'instructor':   # the class list, the subjects and the test clock (settings) are the admin's
        return p[0] not in ('students', 'subjects', 'settings')
    if p[0] != 'excuses' or op.get('d'):
        return False
    if len(p) == 2 and isinstance(p[1], dict):
        v, k = op.get('v'), p[1].get('id')
        return (isinstance(v, dict) and set(v) <= EXCUSE_KEYS and v.get('sid') == acc['id'] and v.get('status') == 'pending'
                and v.get('id') == k and isinstance(v.get('reason', ''), str) and len(v.get('reason', '')) <= 300
                and not any(e.get('id') == k for e in state['excuses'])
                and (v.get('kind') == 'checkin' or not any(e.get('sid') == acc['id'] and e.get('subject') == v.get('subject') and e.get('date') == v.get('date')
                                                          and e.get('kind') != 'checkin' for e in state['excuses'])))   # an absence is excused once, even after a decline
    if len(p) == 3 and isinstance(p[1], dict) and p[2] == 'seen':
        ex = next((e for e in state['excuses'] if e.get('id') == p[1].get('id')), None)
        return bool(ex) and ex.get('sid') == acc['id']
    return False


# ---------- websocket ----------
def frame(text):
    b = text.encode('utf8')
    n = len(b)
    if n < 126:
        h = bytes([0x81, n])
    elif n < 65536:
        h = bytes([0x81, 126]) + struct.pack('>H', n)
    else:
        h = bytes([0x81, 127]) + struct.pack('>Q', n)
    return h + b


def send(w, obj):
    try:
        w.write(frame(json.dumps(obj)))
    except Exception:
        pass


def broadcast(obj, except_w=None):
    f = frame(json.dumps(obj))
    for w in list(clients):
        if w is not except_w:
            try:
                w.write(f)
            except Exception:
                pass


def on_message(w, text):
    try:
        m = json.loads(text)
    except Exception:
        return
    if not isinstance(m, dict):
        return
    t = m.get('t')
    if t == 'hello':
        acc = account_for_token(m.get('token'))
        if not acc:
            send(w, {'t': 'auth'})
            return
        if acc['email'] not in auth['passwords']:   # still on the starting password: no data until a new one is set
            send(w, {'t': 'wait'})
            return
        clients[w] = acc
        if auto_mark():
            persist()
            broadcast({'t': 'state', 'state': state}, w)
        send(w, {'t': 'state', 'state': state})
        return
    acc = clients.get(w)
    if not acc:
        return
    if t == 'patch' and isinstance(m.get('ops'), list):
        good = [op for op in m['ops'] if op_allowed(op, acc)]
        if good:
            apply_ops(state, good)
            persist()
            broadcast({'t': 'patch', 'ops': good}, w)
        if len(good) != len(m['ops']):
            send(w, {'t': 'state', 'state': state})   # some changes were not allowed: put this device back in step
    elif t == 'checkin':
        res, ops = do_checkin(acc, m.get('code'))
        if ops:
            persist()
            broadcast({'t': 'patch', 'ops': ops})
        res['t'] = 'checkin'
        send(w, res)


async def ws_loop(r, w):
    frags = b''
    try:
        while True:
            b0, b1 = await r.readexactly(2)
            fin, op, masked = b0 & 0x80, b0 & 0x0f, b1 & 0x80
            ln = b1 & 0x7f
            if ln == 126:
                ln = struct.unpack('>H', await r.readexactly(2))[0]
            elif ln == 127:
                ln = struct.unpack('>Q', await r.readexactly(8))[0]
            if ln > 5 * 1024 * 1024:
                break
            mk = await r.readexactly(4) if masked else b''
            data = await r.readexactly(ln)
            if masked:
                data = bytes(c ^ mk[i % 4] for i, c in enumerate(data))
            if op == 8:
                break
            if op == 9:
                w.write(bytes([0x8a, len(data)]) + data)
                continue
            if op in (0, 1):
                frags += data
                if len(frags) > 5 * 1024 * 1024:
                    break
                if fin:
                    text, frags = frags.decode('utf8', 'replace'), b''
                    on_message(w, text)
    except (asyncio.IncompleteReadError, ConnectionError):
        pass
    finally:
        clients.pop(w, None)


async def auto_loop():
    while True:
        await asyncio.sleep(15)
        try:
            if auto_mark():
                persist()
                broadcast({'t': 'state', 'state': state})
        except Exception as e:
            print('auto mark failed:', e)


# ---------- http ----------
def lan_urls():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('10.255.255.255', 1))
        ip = s.getsockname()[0]
        s.close()
        if ip and not ip.startswith('127.'):
            return ['http://%s:%d' % (ip, PORT)]
    except Exception:
        pass
    return []


def public_file(path):
    """Maps a URL path to a servable file name, or None. Only the app's own files are public."""
    name = 'index.html' if path == '/' else path.lstrip('/')
    if '\\' in name or any(part in ('', '.', '..') for part in name.split('/')):
        return None
    if name in ROOT_FILES or (name.startswith(PUBLIC_DIRS) and os.path.splitext(name)[1] in TYPES):
        return name
    return None


STATUS_TEXT = {200: 'OK', 400: 'Bad Request', 401: 'Unauthorized', 404: 'Not Found', 429: 'Too Many Requests'}


def respond(w, code, body, ctype='text/plain; charset=utf-8'):
    if isinstance(body, str):
        body = body.encode('utf8')
    w.write(('HTTP/1.1 %d %s\r\nContent-Type: %s\r\nContent-Length: %d\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n'
             % (code, STATUS_TEXT.get(code, 'OK'), ctype, len(body))).encode() + body)


def respond_json(w, code, obj):
    respond(w, code, json.dumps(obj), 'application/json')


def bearer(hd):
    a = hd.get('authorization', '')
    return a[7:].strip() if a.lower().startswith('bearer ') else ''


def api_login(w, body, ip):
    email, pw = str(body.get('email', '')).strip().lower(), str(body.get('password', ''))
    now = time.time()
    key = (ip, email)
    fails[key] = [t for t in fails.get(key, []) if now - t < 300]
    if len(fails[key]) >= 8:
        return respond_json(w, 429, {'error': 'Too many tries. Wait a few minutes and try again.'})
    acc = find_account(email)
    if not acc or not verify(acc, pw):
        fails[key].append(now)
        return respond_json(w, 401, {'error': 'Wrong email or password.'})
    fails.pop(key, None)
    respond_json(w, 200, {'token': new_token(acc['email']), 'account': public(acc)})


def api_password(w, body, tok):
    acc = account_for_token(tok)
    if not acc:
        return respond_json(w, 401, {'error': 'Please log in again.'})
    pw = str(body.get('newPassword', ''))
    if len(pw) < 6:
        return respond_json(w, 400, {'error': 'Use at least 6 characters.'})
    if pw == acc['default']:
        return respond_json(w, 400, {'error': 'Pick something other than your starting password.'})
    auth['passwords'][acc['email']] = hash_pw(pw)
    auth['plain'][acc['email']] = pw
    keep = hashlib.sha256(tok.encode()).hexdigest()   # other devices must log in again with the new password
    auth['tokens'] = {h: t for h, t in auth['tokens'].items() if t['email'] != acc['email'] or h == keep}
    save_auth()
    respond_json(w, 200, {'ok': True})


# ---------- admin ----------
def admin_of(hd):
    acc = account_for_token(bearer(hd))
    return acc if acc and acc['role'] == 'admin' else None


def all_users():
    rows, seen = [], set()
    now = time.time()
    online = {t['email'] for t in auth['tokens'].values() if t['exp'] > now}
    def row(a, source):
        seen.add(a['email'])
        rows.append({'email': a['email'], 'name': a['name'], 'role': a['role'], 'id': a['id'], 'source': source,
                     'ownPassword': a['email'] in auth['passwords'], 'loggedIn': a['email'] in online,
                     'password': auth['plain'].get(a['email'], '') if a['email'] in auth['passwords'] else str(a.get('default', ''))})   # admin only (testing)
    for a in load_json(ACCOUNTS, {}).get('accounts', []):
        acc = find_account(a.get('email'))
        if acc:
            row(acc, 'accounts.json')
    for s in state.get('students', []):
        acc = find_account(email_for(s.get('name'), s.get('id')))
        if acc and acc['email'] not in seen:
            row(acc, 'class list')
    order = {'admin': 0, 'instructor': 1, 'student': 2}
    return sorted(rows, key=lambda r: (order.get(r['role'], 3), r['name'].lower()))


def kick(email):
    """Forgets every login of this account and closes its open connections."""
    auth['tokens'] = {h: t for h, t in auth['tokens'].items() if t['email'] != email}
    for w, a in list(clients.items()):
        if a['email'] == email:
            clients.pop(w, None)
            send(w, {'t': 'auth'})
            try:
                w.close()
            except Exception:
                pass


def api_admin(w, path, body, hd):
    adm = admin_of(hd)
    if not adm:
        return respond_json(w, 401, {'error': 'Admins only.'})
    if path == '/api/admin/users':
        return respond_json(w, 200, {'users': all_users()})
    email = str(body.get('email', '')).strip().lower()
    acc = find_account(email)
    if not acc:
        return respond_json(w, 400, {'error': 'No such account.'})
    if acc['email'] == adm['email']:
        return respond_json(w, 400, {'error': 'Use another admin for your own account, or change it with Log out and a new password.'})
    if path == '/api/admin/reset':   # back to the starting password; they must pick a new one at next login
        auth['passwords'].pop(email, None)
        auth['plain'].pop(email, None)
        kick(email)
        save_auth()
        return respond_json(w, 200, {'ok': True})
    if path == '/api/admin/signout':
        kick(email)
        save_auth()
        return respond_json(w, 200, {'ok': True})
    respond_json(w, 404, {'error': 'Not found'})


async def handle(r, w):
    try:
        head = await asyncio.wait_for(r.readuntil(b'\r\n\r\n'), 10)
    except Exception:
        w.close()
        return
    lines = head.decode('latin1').split('\r\n')
    try:
        method, target, _ = lines[0].split(' ', 2)
    except ValueError:
        w.close()
        return
    hd = {}
    for ln in lines[1:]:
        if ':' in ln:
            k, v = ln.split(':', 1)
            hd[k.strip().lower()] = v.strip()
    path = unquote(target.split('?')[0])
    peer = w.get_extra_info('peername')
    ip = hd.get('x-forwarded-for', '').split(',')[0].strip() or (peer[0] if peer else '')
    body = {}
    if method == 'POST':
        try:
            n = int(hd.get('content-length', '0'))
            if 0 < n <= 4096:
                body = json.loads((await asyncio.wait_for(r.readexactly(n), 10)).decode('utf8'))
        except Exception:
            body = {}
        if not isinstance(body, dict):
            body = {}
    try:
        if path == '/ws' and hd.get('upgrade', '').lower() == 'websocket' and 'sec-websocket-key' in hd:
            acc = base64.b64encode(hashlib.sha1((hd['sec-websocket-key'] + GUID).encode()).digest()).decode()
            w.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n' % acc).encode())
            await ws_loop(r, w)
        elif path == '/api/ping':
            respond_json(w, 200, {'axp': 1, 'lan': lan_urls(), 'domain': domain()})
        elif path == '/api/login' and method == 'POST':
            api_login(w, body, ip)
        elif path == '/api/me':
            acc = account_for_token(bearer(hd))
            respond_json(w, 200, {'account': public(acc)}) if acc else respond_json(w, 401, {'error': 'Please log in again.'})
        elif path == '/api/password' and method == 'POST':
            api_password(w, body, bearer(hd))
        elif path.startswith('/api/admin/') and method in ('GET', 'POST'):
            api_admin(w, path, body, hd)
        elif path == '/api/logout' and method == 'POST':
            auth['tokens'].pop(hashlib.sha256(bearer(hd).encode()).hexdigest(), None)
            save_auth()
            respond_json(w, 200, {'ok': True})
        else:
            name = public_file(path)
            if not name:
                respond(w, 404, 'Not found')
            else:
                try:
                    with open(os.path.join(DIR, name), 'rb') as f:
                        respond(w, 200, f.read(), TYPES[os.path.splitext(name)[1]])
                except Exception:
                    respond(w, 404, 'Not found')
        await w.drain()
    except Exception:
        pass
    w.close()


async def main():
    server = await asyncio.start_server(handle, '0.0.0.0', PORT)
    asyncio.get_event_loop().create_task(auto_loop())
    print('\nAttendXPress is running.\n')
    print('  This computer:  http://localhost:%d' % PORT)
    for u in lan_urls():
        print('  Other devices:  %s   (same Wi-Fi)' % u)
    print('\nData is saved in data.json, passwords in auth.json. Press Ctrl+C to stop.\n')
    async with server:
        await server.serve_forever()


if __name__ == '__main__':
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        write_json(DATA, state)
        print('\nStopped.')
