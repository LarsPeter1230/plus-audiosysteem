"""Bouwt de statische GitHub-Pages-demo uit gerenderde pagina's van een demo-instantie.

Gebruik: python3 demo/build_demo.py <map-met-gerenderde-html> <uitvoermap> [cache-versie]
Zie demo/README.md voor het ophalen van de pagina's (nep-data, nooit winkeldata).
"""
import re, os, sys, shutil

SRC = sys.argv[1] if len(sys.argv) > 1 else "/tmp/demo_src"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/demo"
VER = sys.argv[3] if len(sys.argv) > 3 else "7"
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(OUT, exist_ok=True)
PAGES = ["login", "volume", "presets", "tts", "beheer", "gebruikers", "oidc", "logs",
         "edit_user", "edit_preset"]
NAVMAP = {"/volume": "volume.html", "/presets": "presets.html", "/tts": "tts.html",
          "/beheer": "beheer.html", "/gebruikers": "gebruikers.html", "/admin/oidc": "oidc.html",
          "/logs": "logs.html", "/logout": "login.html", "/onboarding": "volume.html", "/": "volume.html"}

def relink(s):
    for a, b in NAVMAP.items():
        s = s.replace('href="%s"' % a, 'href="%s"' % b)
    s = re.sub(r'href="/gebruikers/[^"/]+/bewerken"', 'href="edit_user.html"', s)
    s = re.sub(r'href="/presets/\d+/bewerken"', 'href="edit_preset.html"', s)
    s = re.sub(r'href="/[a-zA-Z0-9_/-]*"', lambda m: m.group(0) if m.group(0).endswith('.html"') else 'href="#"', s)
    s = s.replace('="/static/', '="static/').replace('url(/static/', 'url(static/')
    s = re.sub(r'action="/[^"]*"', 'action="#"', s)
    return s

def inject(s):
    tag = ('<meta charset="utf-8">\n<script src="brands.js?v=%s"></script>\n'
           '<script src="mock.js?v=%s"></script>') % (VER, VER)
    m = re.search(r"<head[^>]*>", s)
    if m: return s[:m.end()] + "\n" + tag + s[m.end():]
    return tag + "\n" + s

for p in PAGES:
    fp = os.path.join(SRC, p + ".html")
    if not os.path.exists(fp): print("mist", p); continue
    s = open(fp).read()
    s = re.sub(r"[Kk]oelhuis", "Demo", s)   # veiligheidsnet
    s = inject(relink(s))
    open(os.path.join(OUT, p + ".html"), "w").write(s)
    print("built", p, len(s))

if os.path.isdir(os.path.join(HERE, "static")):
    os.makedirs(os.path.join(OUT, "static"), exist_ok=True)
    for f in os.listdir(os.path.join(HERE, "static")):
        shutil.copy(os.path.join(HERE, "static", f), os.path.join(OUT, "static", f))

for f in ("mock.js", "brands.js"):
    if os.path.exists(os.path.join(HERE, f)):
        shutil.copy(os.path.join(HERE, f), os.path.join(OUT, f))

open(os.path.join(OUT, "index.html"), "w").write(
    '<!doctype html><meta charset="utf-8"><title>PLUS Audiosysteem — demo</title>'
    '<meta http-equiv="refresh" content="0; url=login.html">'
    '<body style="font:16px sans-serif;padding:40px">Demo laden… <a href="login.html">Openen</a></body>')
print("built index (→ login)")
