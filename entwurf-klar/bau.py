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
bereich('/* In der Pause zeigt die grosse Zahl die Restzeit', 'function tick() {', lies('pause.js'))
bereich('/* ---------- Lichter:', '/* ---------- Dialoge und Hinweise ---------- */', lies('ansichten.js') + lies('bewegung.js'))
tausch('<div id="app"></div>', '<div id="app" class="app"></div>')
# Fenster gleiten auf und wieder zu, statt zu erscheinen und zu verschwinden
tausch("function closeSheet() { $('#layer').innerHTML = '';", "function closeSheet() { fensterZu();")
tausch("  $('#layer').innerHTML = `<div class=\"overlay\">", "  fensterZu();\n  $('#layer').innerHTML = `<div class=\"overlay\">")
# In der Übersicht oben im Training sind alle Spalten gleich breit. Dort passt nur der kurze Name.
tausch("s:'Schulterpresse'", "s:'Schulter'")
# Hinter „⋯“ liegt mehr als in der App: auch die gemachten Sätze lassen sich von dort ändern
bereich('  mehr: () => {', "  'mark-fail': () => {", lies('mehr.js'))
# Im Plan steht in der Zeile, was als Nächstes dran ist. Ändert man eine Zahl, stimmt sie sofort.
tausch("$('em', det).textContent = `${c.sets} × ${c.min}–${topReps(c)}`;", "$('summary', det).innerHTML = planZeile(id);")
# Der Knopf „Alle Sätze geschafft“ sagt selbst, was er tut
tausch("(fill ? 'Alles gemacht, nur nicht abgehakt? Dann tippe auf „Alle Sätze geschafft“. ' : '')\n      + ", '')
t = t.replace("'secondary bad'", "'taste bad'").replace("'secondary'", "'taste'").replace('"secondary file"', '"taste file"')
assert 'secondary' not in t
# Ein Doppeltipp darf nach einem Wechsel nicht den nächsten Knopf treffen
tausch("if (Date.now() < lockUntil && b.closest('.dock, .mini')) return;",
       "if (Date.now() < lockUntil && b.closest('.dock, .mini, .kopf') || Date.now() - viewAt < 650 && b.closest('.leiste')) return;")
schreib('app.html')

# ---------- Die Vorschau ----------
tausch('<title>Satz für Satz</title>', '<title>Satz für Satz Vorschau 2</title>')
t = re.sub(r'<meta name="claude:search" content="[^"]*">', '<meta name="claude:search" content="Klickbarer Entwurf für ein neues Aussehen einer Trainings-App fürs Handy, mit erfundenen Beispieldaten. Jeder Satz ist ein Strich: oben im Training stehen alle Übungen mit ihren Strichen, darunter gross Gewicht und Wiederholungen, in der Pause die Restzeit. Auf der Startseite liegen zwei farbige Karten übereinander, Upper blau und Lower orange. Schwarzer Grund, ein heller Hauptknopf, weiche Übergänge. Auch: Gym-Log, Trainingstagebuch, Workout-Tracker, App-Design.">', t, count=1)
# Kein Weg zu den echten Daten: eigener Schlüssel, keine Cloud, nichts wird gelesen oder gespeichert
tausch("const KEY = 'satz-fuer-satz-v1';", "const KEY = 'satz-fuer-satz-vorschau';")
tausch('\ninitSync();\n', "\nsetSync('local');\n")
bereich('async function initSync() {', '/* ---------- Ton, Vibration, Bildschirm ---------- */', '')
bereich('let storageOk = true, hadLocal = false;', 'const touchEx', '/* Die Vorschau speichert nichts. */\nlet storageOk = true, hadLocal = true;\nfunction saveLocal() {}\n')
# Den Bildschirm wach halten braucht die Vorschau nicht
bereich('/* Claude lässt den Bildschirm nicht wach halten.', '/* Der Bildschirm bleibt an, solange', '')
i = t.index('async function keepAwake() {')
t = t[:i] + 'function keepAwake() {}\n' + t[t.index('\n}\n', i) + 3:]
tausch("local:'Nur auf diesem Gerät'", "local:'Nur Beispieldaten'")
# Im Training sagt die App nur etwas, wenn das Speichern klemmt. In der Vorschau klemmt nichts.
tausch("quiet && (s === 'ok' || s === 'saving')", "quiet && s === 'local'")
tausch('/* Wohin beim Öffnen:', lies('beispiel.js') + '/* Wohin beim Öffnen:')
tausch('    <claude-share></claude-share>\n', '')
schreib('vorschau.html')
