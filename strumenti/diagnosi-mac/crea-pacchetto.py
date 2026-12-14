"""Crea diagnosi/bottegatech-diagnosi-mac.zip e copia la pagina in diagnosi/index.html."""
import os, shutil, sys, zipfile
sys.dont_write_bytecode = True
QUI = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(QUI, '..', '..', 'diagnosi')
FILES = ['Avvia BottegaTech Diagnosi.command', 'bottegatech_diagnosi.py', 'diagnosi.html', 'requirements.txt', 'LEGGIMI.txt']
os.makedirs(DEST, exist_ok=True)
with zipfile.ZipFile(os.path.join(DEST, 'bottegatech-diagnosi-mac.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
    for f in FILES:
        info = zipfile.ZipInfo('BottegaTech Diagnosi/' + f, date_time=(2026, 12, 9, 12, 0, 0))
        mode = 0o755 if f.endswith('.command') or f.endswith('.py') else 0o644
        info.external_attr = (0o100000 | mode) << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, open(os.path.join(QUI, f), 'rb').read())
# pagina dentro BottegaTech: con i dati di esempio del programma (--demo)
import json, re, sys
sys.path.insert(0, QUI)
import bottegatech_diagnosi as g
g.demo()
html = open(os.path.join(QUI, 'diagnosi.html'), encoding='utf-8').read()
demo_js = json.dumps(g.stato['demo']['report'], ensure_ascii=False, default=str).replace('</', '<\\/')
html = html.replace('/*DEMO*/null/*FINE*/', '/*DEMO*/' + demo_js + '/*FINE*/')
html = html.replace('/*VER*/null/*FINEVER*/', '/*VER*/' + json.dumps(g.VERSIONE) + '/*FINEVER*/')
import hashlib
h = hashlib.md5(open(os.path.join(DEST, 'bottegatech-diagnosi-mac.zip'), 'rb').read()).hexdigest()[:8]
html = html.replace('href="./bottegatech-diagnosi-mac.zip"', 'href="./bottegatech-diagnosi-mac.zip?v=' + h + '"')
open(os.path.join(DEST, 'index.html'), 'w', encoding='utf-8').write(html)
print('ok')
