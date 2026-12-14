"""AttendXPress live-sync server. Python 3.8+, no packages needed.
Run:  python server.py        then open  http://localhost:3000
Phones on the same Wi-Fi open the address it prints (http://192.168.x.x:3000)."""
import asyncio, base64, hashlib, json, os, socket, struct
from urllib.parse import unquote

PORT = int(os.environ.get('PORT', 3000))
DIR = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(DIR, 'data.json')
ROOT_FILES = {'index.html', 'README.md', 'config.json', 'accounts.json'}
PUBLIC_DIRS = ('js/', 'css/', 'vendor/', 'assets/')   # everything else (data.json, server.py) is never served
TYPES = {'.png': 'image/png', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2'}
GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

state = None
try:
    with open(DATA, encoding='utf8') as f:
        state = json.load(f)
except Exception:
    state = None
clients = set()
save_handle = None


def persist():
    global save_handle
    loop = asyncio.get_event_loop()
    if save_handle:
        save_handle.cancel()

    def write():
        try:
            with open(DATA, 'w', encoding='utf8') as f:
                json.dump(state, f)
        except Exception as e:
            print('Could not write data.json:', e)
    save_handle = loop.call_later(0.4, write)


# ---------- patches (same logic as app.js) ----------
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
    global state
    try:
        m = json.loads(text)
    except Exception:
        return
    t = m.get('t')
    if t == 'hello':
        send(w, {'t': 'state', 'state': state} if state else {'t': 'empty'})
    elif t == 'full' and m.get('state') and not state:
        state = m['state']; persist(); broadcast({'t': 'state', 'state': state}, w)
    elif t == 'reset' and m.get('state'):
        state = m['state']; persist(); broadcast({'t': 'state', 'state': state}, w)
    elif t == 'patch' and isinstance(m.get('ops'), list) and state:
        apply_ops(state, m['ops']); persist(); broadcast({'t': 'patch', 'ops': m['ops']}, w)


async def ws_loop(r, w):
    clients.add(w)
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
            if ln > 20 * 1024 * 1024:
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
                if fin:
                    text, frags = frags.decode('utf8', 'replace'), b''
                    on_message(w, text)
    except (asyncio.IncompleteReadError, ConnectionError):
        pass
    finally:
        clients.discard(w)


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


def respond(w, code, body, ctype='text/plain; charset=utf-8'):
    if isinstance(body, str):
        body = body.encode('utf8')
    w.write(('HTTP/1.1 %d %s\r\nContent-Type: %s\r\nContent-Length: %d\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n'
             % (code, 'OK' if code == 200 else 'Not Found', ctype, len(body))).encode() + body)


async def handle(r, w):
    try:
        head = await asyncio.wait_for(r.readuntil(b'\r\n\r\n'), 10)
    except Exception:
        w.close(); return
    lines = head.decode('latin1').split('\r\n')
    try:
        method, target, _ = lines[0].split(' ', 2)
    except ValueError:
        w.close(); return
    hd = {}
    for ln in lines[1:]:
        if ':' in ln:
            k, v = ln.split(':', 1)
            hd[k.strip().lower()] = v.strip()
    path = unquote(target.split('?')[0])
    if path == '/ws' and hd.get('upgrade', '').lower() == 'websocket' and 'sec-websocket-key' in hd:
        acc = base64.b64encode(hashlib.sha1((hd['sec-websocket-key'] + GUID).encode()).digest()).decode()
        w.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n' % acc).encode())
        await ws_loop(r, w)
    elif path == '/api/ping':
        respond(w, 200, json.dumps({'axp': 1, 'lan': lan_urls()}), 'application/json')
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
    try:
        await w.drain()
    except Exception:
        pass
    w.close()


async def main():
    server = await asyncio.start_server(handle, '0.0.0.0', PORT)
    print('\nAttendXPress is running.\n')
    print('  This computer:  http://localhost:%d' % PORT)
    for u in lan_urls():
        print('  Other devices:  %s   (same Wi-Fi)' % u)
    print('\nData is saved in data.json. Press Ctrl+C to stop.\n')
    async with server:
        await server.serve_forever()


if __name__ == '__main__':
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        if state is not None:
            with open(DATA, 'w', encoding='utf8') as f:
                json.dump(state, f)
        print('\nStopped.')
