#!/usr/bin/env python3
"""Put the SAME Supabase connection into BOTH Owner/index.html and Visitor/index.html.

Why this exists: both builds ship with an EMPTY <script id="nb-config"> tag, so the page has no
Project URL / key and the Visitor shows "not set up". Normally the Owner editor fills it when you press
"Visitor file"; this script does the same thing directly, identically for both files, and checks it.

Usage (from the GiftBox folder):
  python3 Supabase-Setup/set-supabase-config.py --url https://xxxx.supabase.co --key <PUBLISHABLE or anon key>
  python3 Supabase-Setup/set-supabase-config.py --check          # verify both files + (optional) ping Supabase
Add --online to --check to test the URL/key and whether the voice_memories table exists (needs internet).

Safety: refuses service_role / sb_secret_ keys. Only the public (publishable/anon) key is ever written.
"""
import argparse, base64, json, re, sys, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = [ROOT / 'Owner' / 'index.html', ROOT / 'Visitor' / 'index.html']
TAG = re.compile(r'(<script type="text/plain" id="nb-config">)([\s\S]*?)(</script>)')

def jwt_role(k):
    try:
        b = k.split('.')[1]; b += '=' * (-len(b) % 4)
        return json.loads(base64.urlsafe_b64decode(b)).get('role')
    except Exception:
        return None

def validate(url, key):
    url = url.strip().rstrip('/'); key = key.strip()
    if not re.match(r'^https://[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$', url, re.I): sys.exit('URL must look like https://xxxx.supabase.co')
    if 'xxxx' in url: sys.exit('That is the placeholder URL - use your real Project URL.')
    if len(key) < 20: sys.exit('Key looks too short.')
    if key.startswith('sb_secret_') or jwt_role(key) == 'service_role': sys.exit('REFUSED: that is a secret/service_role key. Use the Publishable (anon) key only.')
    return url, key

def read_cfg(f):
    m = TAG.search(f.read_text(encoding='utf-8'))
    if not m: return 'NO-TAG'
    t = m.group(2).strip()
    return json.loads(t) if t else None

def probe(cfg):
    h = {'apikey': cfg['key']}
    if cfg['key'].startswith('eyJ'): h['Authorization'] = 'Bearer ' + cfg['key']
    def get(path):
        try:
            with urllib.request.urlopen(urllib.request.Request(cfg['url'] + path, headers=h), timeout=15) as r: return r.status, r.read(400).decode('utf8', 'ignore')
        except urllib.error.HTTPError as e: return e.code, e.read(400).decode('utf8', 'ignore')
        except Exception as e: return 0, str(e)
    s, b = get('/auth/v1/settings'); print('  Auth settings      :', s, '(200 = URL + key accepted)' if s == 200 else b[:120])
    if s == 200:
        try: print('  Public sign-ups    :', 'OFF (good)' if json.loads(b + '') .get('disable_signup') else 'check in dashboard')
        except Exception: pass
    s, b = get('/rest/v1/voice_memories?select=id&limit=1'); print('  voice_memories     :', s, {404: 'TABLE MISSING - run voice_memories_setup.sql', 401: 'exists, public key cannot read (correct)', 403: 'exists, public key cannot read (correct)'}.get(s, b[:100]))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); ap.add_argument('--key'); ap.add_argument('--check', action='store_true'); ap.add_argument('--online', action='store_true')
    a = ap.parse_args()
    if a.url or a.key:
        if not (a.url and a.key): sys.exit('Give both --url and --key')
        url, key = validate(a.url, a.key); blob = json.dumps({'url': url, 'key': key}, separators=(',', ':'))
        for f in FILES:
            t = f.read_text(encoding='utf-8'); n, c = TAG.subn(lambda m: m.group(1) + blob + m.group(3), t, count=1)
            if c != 1: sys.exit('nb-config tag not found in ' + str(f))
            f.write_text(n, encoding='utf-8'); print('wrote connection into', f.relative_to(ROOT))
    cfgs = [read_cfg(f) for f in FILES]
    for f, c in zip(FILES, cfgs): print(f.relative_to(ROOT), '->', 'EMPTY (not connected)' if c is None else ('NO TAG' if c == 'NO-TAG' else c['url'] + '  key ' + c['key'][:12] + '...'))
    same = cfgs[0] == cfgs[1] and isinstance(cfgs[0], dict)
    print('Owner and Visitor identical:', 'YES' if same else 'NO')
    if (a.check or a.online) and same and a.online: probe(cfgs[0])
    sys.exit(0 if same else 1)
main()
