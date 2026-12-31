# Entwurf „Klar“

Ein anderes Aussehen für „Satz für Satz“, zum Anschauen. **Die App selbst (`../satz-fuer-satz.html`) ist davon nicht betroffen.**

Die Idee: **Jeder Satz ist ein Strich.** Den Strich gibt es überall gleich, bei jeder Übung und in jeder Ansicht, und er ist fast das Einzige, was Farbe hat.

Der Entwurf davor hiess „Gedimmt“ (Commit d006d1c). Er zeigte einen gezeichneten Körper, matte Farben und die Striche nur noch bei der aktuellen Übung. Das wirkte zu wenig professionell, und die Striche bei den einzelnen Übungen fehlten. Der kräftige Entwurf `../entwurf-farblicht` bleibt als Reserve liegen.

Die Regeln:

- **Farbig heisst gemacht**, rot heisst nicht geschafft, grau heisst noch offen. Der Satz, der als Nächstes kommt, ist etwas heller. Upper ist blau, Lower orange.
- **Drei Grautöne, drei Bedeutungen.** Dunkel ist zum Ablesen, heller sind Tasten, am hellsten ist, was gewählt oder gedrückt ist.
- **Weiss ist pro Bildschirm nur eines: der Hauptknopf.**
- **Alles steht in einer Flucht.** Titel, Striche, Anzeige und Knöpfe beginnen und enden an derselben Kante.
- **Nichts leuchtet, nichts flackert.** Jede Bewegung geht nur in eine Richtung und dauert höchstens eine halbe Sekunde.

| Bildschirm | Zu sehen | Einen Tipp entfernt |
|---|---|---|
| Start | die Woche, Upper und Lower als zwei Tasten, alle Übungen des Tages mit Strichen und Gewicht, der Hauptknopf | der Streak: in der Übersicht |
| Training | oben alle Übungen mit Namen und Strichen, darunter die aktuelle mit Notiz, ihre Sätze, die Anzeige mit Gewicht und Wiederholungen, der Hauptknopf | hinter „⋯“: letztes Mal, Video, Notiz, Gewicht, gemachte Sätze ändern, später machen |
| Pause | dasselbe, nur zeigt die Anzeige die Restzeit, mit −15 und +15. Der Hauptknopf lädt sich von links nach rechts auf | |
| Nach dem Training | wie viele Sätze in wie vielen Minuten, jeder Satz als Strich, was beim nächsten Mal dran ist | eine Übung anders werten |
| Übersicht | drei Zahlen, der Verlauf einer Übung, die letzten Trainings | die Sätze eines Trainings, und im Verlauf jeder einzelne Tag |
| Plan | jede Übung mit Strichen und dem, was als Nächstes dran ist | alle Zahlen einer Übung, die vier Einstellungen |

Zwei Dinge aus der App gibt es hier nicht mehr: „+15“ nach dem Ende der Pause und die Liste der letzten drei Male unter dem Verlauf.

Quer gehalten steht die Übung links und alles zum Arbeiten rechts.

## Bauen

`python3 bau.py ../satz-fuer-satz.html` nimmt die App, tauscht nur das Aussehen aus und schreibt zwei Dateien:

| Datei | Inhalt |
|---|---|
| `vorschau.html` | mit erfundenen Beispieldaten. Speichert nichts, liest nichts, keine Cloud |
| `app.html` | die ganze App im neuen Aussehen, gleiche Logik und gleiches Datenformat |

Beide brauchen `schrift.woff2` im selben Ordner. Bricht der Bau ab, hat sich in der App eine Stelle geändert, die er austauscht.

| Quelle | Inhalt |
|---|---|
| `stil.css` | Farben, Tasten, Abstände |
| `ansichten.js` | die Striche und die fünf Ansichten |
| `mehr.js` | das Fenster hinter „⋯“ |
| `pause.js` | Restzeit und der Hauptknopf, der sich auflädt |
| `beispiel.js` | erfundene Trainings für die Vorschau |

## Tests

Nach dem Bauen, aus diesem Ordner: `node --test tests/*.test.js`

- `training.test.js` und `bedienung.test.js`: wie bei der App, angepasst an die neuen Wege
- `speicher.test.js`: Speicher und Cloud, dieselben Tests wie bei der App
- `aussehen.test.js`: geht durch alle Ansichten, macht Bilder und misst darin nach. Jede Übung hat überall einen Strich pro Satz in der richtigen Farbe. Alles Antippbare liegt auf einer sichtbaren Taste und ist gross genug, nichts anderes sieht so aus. Alles steht in einer Flucht, kein Text liegt über einem anderen oder ist zu blass, nichts ist grell, und kein Bildschirm ist überladen.

## Schrift

`schrift.woff2` ist ein verkleinerter Auszug aus Mona Sans, derselben Schrift wie in der App, aber mit den schmalen Breiten für die Übungsnamen. Im Stil heisst sie „Satz Sans“. Lizenz: `SCHRIFT-LIZENZ.txt` (SIL Open Font License 1.1).
