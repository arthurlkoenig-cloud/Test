"""Setzt aus der echten App und dem neuen Aussehen zwei Dateien zusammen. Die App selbst bleibt unverändert.

    python3 bau.py ../satz-fuer-satz.html

app.html      = die ganze App im neuen Aussehen (gleiche Logik, gleiches Datenformat)
vorschau.html = dasselbe mit erfundenen Beispieldaten, ohne jeden Speicher"""
import os, re, sys

hier = os.path.dirname(os.path.abspath(__file__))
t = open(sys.argv[1], encoding='utf8').read()

def lies(name):
    return open(os.path.join(hier, name), encoding='utf8').read()

def schreib(name):
    with open(os.path.join(hier, name), 'w', encoding='utf8') as f:
        f.write(t)
    print(name, len(t), 'Zeichen')

def tausch(alt, neu):
    """Ersetzt eine Stelle, die es genau einmal gibt. Sonst bricht der Bau ab, statt still etwas Falsches zu liefern."""
    global t
    assert t.count(alt) == 1, (t.count(alt), alt[:90])
    t = t.replace(alt, neu)

def bereich(von, bis, neu):
    """Ersetzt alles ab "von" bis vor "bis"."""
    global t
    assert t.count(von) == 1, (t.count(von), von[:90])
    i = t.index(von)
    t = t[:i] + neu + t[t.index(bis, i):]

# ---------- Die App im neuen Aussehen ----------
bereich('<style>', '</style>', '<style>\n' + lies('stil.css'))
tausch('<meta name="theme-color" content="#0f1216">',
       '<meta name="theme-color" content="#000000">\n<link rel="preload" href="schrift.woff2" as="font" type="font/woff2" crossorigin>')
bereich('function paintRest() {', 'function tick() {', lies('pause.js'))
bereich('/* ---------- Anzeigen ---------- */', '/* ---------- Dialoge und Hinweise ---------- */', lies('ansichten.js'))
tausch("jump: b => { const a = S.active.v; a.cur = Number(b.dataset.v); adj = null; lockTaps(); changeActive(); },", """jump: b => { const a = S.active.v; closeSheet(); a.cur = Number(b.dataset.v); adj = null; lockTaps(); changeActive(); },
  alle: () => {
    const a = S.active.v;
    sheet(`<h2>${DAY[a.type]}</h2><ul class="uebungen">${order(a).map((id, i) => {
      const c = S.ex[id], sets = a.data[id] ? a.data[id].sets : [];
      return `<li><button data-a="jump" data-v="${i}"${i === a.cur ? ' aria-current="step"' : ''}${isDone(a, id) ? ' class="fertig"' : ''}><span class="name">${DEF[id].n}</span><span class="num">${c.w == null ? 'Gewicht offen' : `${kg(c.w)} kg × ${c.reps}`}</span>${strokes(a.type, [Array.from({length:Math.max(c.sets, sets.length)}, (_, k) => light(sets[k]))])}</button></li>`;
    }).join('')}</ul>`, [{label:'Schliessen'}]);
  },""")
tausch("const fmtDate = t => new Date(t).toLocaleDateString('de-DE', {weekday:'short', day:'2-digit', month:'2-digit'});",
       "const fmtDate = t => { const d = new Date(t); return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()] + ' ' + p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.'; };")
# Die Schrift liegt bei, von aussen wird keine mehr geladen
i = t.index('/* Schriften erst jetzt laden')
t = t[:i].rstrip('\n') + '\n' + t[t.index('\n\n', i) + 1:]
schreib('app.html')

# ---------- Die Vorschau ----------
tausch('<title>Satz für Satz</title>', '<title>Satz für Satz Vorschau</title>')
t = re.sub(r'<meta name="claude:search" content="[^"]*">', '<meta name="claude:search" content="Klickbarer Entwurf für ein neues Aussehen einer Trainings-App fürs Handy, mit erfundenen Beispieldaten. Man wählt ein Training, hakt Sätze ab, sieht die Pause ablaufen und schaut Verlauf und Plan an. Schwarzer Grund, jeder Satz ist eine Lichtröhre, die angeht. Auch: Gym-Log, Trainingstagebuch, Workout-Tracker, App-Design.">', t, count=1)
# Kein Weg zu den echten Daten: eigener Schlüssel, keine Cloud, nichts wird gelesen oder gespeichert
tausch("const KEY = 'satz-fuer-satz-v1';", "const KEY = 'satz-fuer-satz-vorschau';")
tausch('\ninitSync();\n', "\nsetSync('local');\n")
bereich('async function initSync() {', '/* ---------- Ton, Vibration, Bildschirm ---------- */', '')
bereich('let storageOk = true, hadLocal = false;', 'const touchEx', '/* Die Vorschau speichert nichts. */\nlet storageOk = true, hadLocal = true;\nfunction saveLocal() {}\n')
# Den Bildschirm wach halten braucht die Vorschau nicht
i = t.index('async function keepAwake() {')
t = t[:i] + 'function keepAwake() {}\n' + t[t.index('\n}\n', i) + 3:]
tausch("local:'Nur auf diesem Gerät'", "local:'Vorschau mit Beispieldaten'")
tausch('/* Wohin beim Öffnen:', lies('beispiel.js') + '/* Wohin beim Öffnen:')
for zeile in ('    <claude-share></claude-share>\n', '      ${wakeHint()}\n', '      <p class="small">${syncTag(true)}</p>\n'):
    tausch(zeile, '')
bereich('/* Hinweis, falls der Bildschirm', 'function vTrain()', '')
schreib('vorschau.html')
