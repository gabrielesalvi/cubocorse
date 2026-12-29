"""Prepara public/ con la versione giocabile di Cubo Corse, servita su https://cubocorse.gabrielesalvi.com

Uso: ~/.openclaw/.venv/bin/python3 strumenti/importa.py              → la versione principale in public/
     ~/.openclaw/.venv/bin/python3 strumenti/importa.py --rev v1.1.0      → la versione principale da un tag preciso
     ~/.openclaw/.venv/bin/python3 strumenti/importa.py --sotto test → una copia di prova in public/test/
       (22-11, Gabriele: prove dal telefono senza Tailscale; la versione principale resta quella pubblicata, la copia di
       prova non va sui motori di ricerca. Era /mobile fino al 04-12, rinominata /test da Gabriele: si usa per provare
       tutto, non solo il telefono. public/mobile/ resta solo come rinvio a /test, scritto a mano: vedi RINVII)
La versione principale ricostruisce public/ ma lascia stare le copie di prova (SOTTO).
Prende il gioco dall'ULTIMO COMMIT del repo privato (workspace/projects/cubo-corse), non dai file non committati.
Si porta solo quello che serve per giocare: index.html, style.css, src/, vendor/, data/monza.json, data/versioni-piste.json,
CHANGELOG.md e, dal gioco unito
(fase 0, 20-11-2026), cs/ = costruttori e pacchetti dei circuiti di Circuit Studio (Roncadelle e Nenni, ~15 MB).
Restano fuori test, strumenti, documenti e tessere satellitari. I font Google sono locali (risorse/).
"""
import io
import sys
import shutil
import subprocess
import tarfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
ORIGINE = Path.home() / '.openclaw/workspace/projects/cubo-corse'
PUBBLICO = RADICE / 'public'
SOTTO = ('test',)                         # copie di prova in sottocartelle: la versione principale non le cancella
RINVII = ('mobile',)                      # 04-12: vecchi indirizzi delle copie di prova, cartelle di rinvio da non toccare
sotto = sys.argv[sys.argv.index('--sotto') + 1] if '--sotto' in sys.argv else None
if sotto and sotto not in SOTTO: raise SystemExit(f'--sotto: solo {SOTTO}')
DEST = PUBBLICO / sotto if sotto else PUBBLICO
RISORSE = RADICE / 'risorse'
DOMINIO = 'cubocorse.gabrielesalvi.com'
# 22-11 (fase 2d): anche manifest.webmanifest, sw.js e icone/ (app sulla schermata Home, gioco tenuto sul telefono)
# 15-12 (Cubo Corse 1.3.0): anche data/spa.json (Spa; il mondo voxel lo carica insieme a monza.json: senza, non parte nessuna pista voxel)
# 22-11 (fase 1): anche data/nomi-vietati.json (filtro dei nomi dei record)
# anche data/caschi-ia.webp (caschi dei piloti dell'IA; li usa style.css: senza, in gara e nei risultati non si vedono)
# 21-11 (Cubo Corse 1.0): anche CHANGELOG.md (pannello «Novità») e data/versioni-piste.json (record per versione della pista)
# 01-12: anche privacy.html (informativa, link da Impostazioni › Info)
# 09-12: anche cs/sorgenti/ (le grafiche dei manifesti delle piste di Circuit Studio, importate da tools/importa-cs.py)
# anche data/plastico/ (scenario dei plastici dei record di Monza, Spa, Porto e Colline: senza, il plastico è senza palazzi né alberi veri)
PRENDI = ('index.html', 'style.css', 'src/', 'vendor/', 'data/monza.json', 'data/spa.json', 'data/versioni-piste.json', 'data/nomi-vietati.json', 'data/caschi-ia.webp', 'data/plastico/', 'CHANGELOG.md', 'cs/viewer/', 'cs/pacchetti/', 'cs/sorgenti/',
          'manifest.webmanifest', 'sw.js', 'icone/', 'privacy.html')
GOOGLE = '''  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,500;0,600;0,800;1,700;1,800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
'''
TESTA = '''  <meta name="description" content="Cubo Corse: gioco di corse GT nel browser, con Monza 1:1 in voxel e il circuito cittadino di Roncadelle. Un progetto di Gabriele Salvi." />
  <link rel="icon" href="favicon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="fonts/fonts.css" />
'''

# 01-12: --rev v1.1.0 = un commit o un tag preciso del gioco (per ripubblicare la versione rilasciata senza il lavoro nuovo)
REV = sys.argv[sys.argv.index('--rev') + 1] if '--rev' in sys.argv else 'HEAD'
commit = subprocess.run(['git', '-C', str(ORIGINE), 'rev-parse', '--short', REV + '^{commit}'],
                        check=True, capture_output=True, text=True).stdout.strip()
archivio = subprocess.run(['git', '-C', str(ORIGINE), 'archive', '--format=tar', REV],
                          check=True, capture_output=True).stdout

if sotto:
    if DEST.exists(): shutil.rmtree(DEST)
    DEST.mkdir(parents=True)
else:
    DEST.mkdir(exist_ok=True)
    for p in DEST.iterdir():              # tutto da capo, tranne le copie di prova
        if p.name in SOTTO or p.name in RINVII: continue
        shutil.rmtree(p) if p.is_dir() else p.unlink()
with tarfile.open(fileobj=io.BytesIO(archivio)) as tar:
    scelti = [m for m in tar.getmembers()
              if m.isfile() and any(m.name == p or (p.endswith('/') and m.name.startswith(p)) for p in PRENDI)
              and not m.name.endswith('.map')]
    tar.extractall(DEST, members=scelti, filter='data')

(DEST / 'fonts').mkdir()
for f in RISORSE.glob('*.woff2'):
    shutil.copy(f, DEST / 'fonts' / f.name)
shutil.copy(RISORSE / 'fonts.css', DEST / 'fonts' / 'fonts.css')
shutil.copy(RISORSE / 'favicon.svg', DEST / 'favicon.svg')

html = (DEST / 'index.html').read_text(encoding='utf-8')
if GOOGLE not in html:
    raise SystemExit('index.html del gioco è cambiato: aggiorna il blocco GOOGLE in questo script')
html = html.replace(GOOGLE, TESTA)
# 30-11 (Gabriele: «Cloudflare Web Analytics ok»): visite senza cookie. Il codice del sito di analytics (pubblico: finisce
# nella pagina) sta in risorse/cloudflare-web-analytics.txt; senza il file niente script.
CFWA = RISORSE / 'cloudflare-web-analytics.txt'
if CFWA.exists() and CFWA.read_text().strip():
    tok = CFWA.read_text().strip()
    if not __import__('re').fullmatch(r'[0-9a-f]{32}', tok): raise SystemExit('risorse/cloudflare-web-analytics.txt: codice non valido')
    html = html.replace('</head>', f'''  <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{{"token": "{tok}"}}'></script>\n</head>''', 1)
if sotto: html = html.replace('<title>Cubo Corse</title>', '<title>Cubo Corse · prova</title>\n  <meta name="robots" content="noindex" />', 1)
(DEST / 'index.html').write_text(html, encoding='utf-8')
if not sotto: (DEST / 'CNAME').write_text(DOMINIO + '\n')
# 21-11: numero di versione del gioco (src/versione.js, lo imposta tools/rilascio.py) + commit
import re
ver = re.search(r"VERSIONE = '([^']+)'", (DEST / 'src' / 'versione.js').read_text(encoding='utf-8'))
(DEST / 'VERSIONE.txt').write_text(f'cubo-corse {ver.group(1) if ver else "?"} ({commit}){" · copia di prova " + sotto if sotto else ""}\n')

# 27-11: il service worker porta anche il commit → ogni pubblicazione (anche su /test, dove la versione resta uguale)
# è un service worker nuovo: il telefono lo installa, butta le copie vecchie e l'app si aggiorna
T = DEST / 'src' / 'ui' / 'tocco.js'
REG = "sw.js?v=${encodeURIComponent(versione)}"
t = T.read_text(encoding='utf-8')
if REG not in t: raise SystemExit('registrazione del service worker cambiata in src/ui/tocco.js: aggiorna REG in questo script')
T.write_text(t.replace(REG, "sw.js?v=${encodeURIComponent(versione + '-%s')}" % commit), encoding='utf-8')
VJ = DEST / 'src' / 'versione.js'
vj = VJ.read_text(encoding='utf-8')
if "export const COMMIT = '';" not in vj: raise SystemExit('src/versione.js: manca COMMIT, aggiorna questo script')
vj = vj.replace("export const COMMIT = '';", f"export const COMMIT = '{commit}';")   # 27-11: nella riga «Cali»
if sotto:   # 09-12: copia di prova → il pannello Novità mostra la versione in arrivo (src/ui/novita.js)
    if "export const PROVA = '';" not in vj: raise SystemExit('src/versione.js: manca PROVA, aggiorna questo script')
    vj = vj.replace("export const PROVA = '';", f"export const PROVA = '{sotto}';")
VJ.write_text(vj, encoding='utf-8')
(DEST / 'manifest.webmanifest').write_text((DEST / 'manifest.webmanifest').read_text(encoding='utf-8').replace('"lang": "it",', f'"lang": "it",\n  "version": "{ver.group(1) if ver else "?"}-{commit}",', 1), encoding='utf-8')

n = sum(1 for p in DEST.rglob('*') if p.is_file())
mb = sum(p.stat().st_size for p in DEST.rglob('*') if p.is_file()) / 1e6
print(f'ok → {DEST}  ·  cubo-corse {commit}  ·  {n} file, {mb:.1f} MB')
