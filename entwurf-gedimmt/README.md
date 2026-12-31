# Entwurf „Gedimmt“

Der ruhige Mix aus zwei Aussehen von „Satz für Satz“: „Licht“, so sieht die App heute aus, und „Farbe“ (Commit 094c3a6). Zum Anschauen. **Die App selbst (`../satz-fuer-satz.html`) ist davon nicht betroffen.**

Der Entwurf davor, `../entwurf-farblicht`, ist kräftiger. Er war ein wenig zu flashy und bleibt als Reserve liegen. Die erste Fassung von „Gedimmt“ (Commit ea20940) war ein wenig zu voll: 47 Kästchen, Striche und Zeichen auf einem Bildschirm im Training. Jetzt sind es 16.

Die Regeln:

- **Zu sehen ist nur, was man gerade braucht.** Alles andere ist einen Tipp entfernt.
- **Was auf einer grauen Fläche liegt, kann man antippen.** Zusammengehöriges teilt sich eine Fläche. Text ohne Fläche ist nie eine Taste.
- **Matte Farbe heisst gewählt oder gemacht.** Upper ist blau, Lower rot. Gelb heisst nicht geschafft.
- **Hell ist pro Bildschirm nur eines: der Hauptknopf.** Nur er hat einen Hauch von Schein.
- **Nichts flackert.** Jede Bewegung geht nur in eine Richtung und dauert höchstens eine halbe Sekunde.

| Bildschirm | Zu sehen | Einen Tipp entfernt |
|---|---|---|
| Start | die Woche, Upper und Lower als zwei Tasten, die zusammen einen Körper zeigen, der Hauptknopf | die Gewichte aller Übungen: im Plan. Der Streak: in der Übersicht |
| Training | alle Übungen mit Namen, darunter die Übung mit Notiz, der Satz, Gewicht und Wiederholungen, der Hauptknopf | hinter „⋯“: letztes Mal, Video, Notiz, Gewicht, gemachte Sätze ändern, später machen |
| Pause | dasselbe, nur steht statt Gewicht und Wiederholungen die Restzeit da, mit −15 und +15. Der Hauptknopf lädt sich von links nach rechts auf | |
| Übersicht | drei Zahlen, der Verlauf einer Übung, die letzten Trainings | die Sätze eines Trainings, und im Verlauf jeder einzelne Tag |
| Plan | jede Übung mit dem, was als Nächstes dran ist | alle Zahlen einer Übung, die vier Einstellungen |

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
| `figur.js` | der Körper, Muskel für Muskel gezeichnet |
| `ansichten.js` | die fünf Ansichten |
| `mehr.js` | das Fenster hinter „⋯“ |
| `pause.js` | Restzeit und der Hauptknopf, der sich auflädt |
| `beispiel.js` | erfundene Trainings für die Vorschau |

## Tests

Nach dem Bauen, aus diesem Ordner: `node --test tests/*.test.js`

- `training.test.js` und `bedienung.test.js`: wie bei der App, angepasst an die neuen Wege
- `speicher.test.js`: Speicher und Cloud, dieselben Tests wie bei der App
- `aussehen.test.js`: geht durch alle Ansichten, macht Bilder und misst darin nach. Alles Antippbare liegt auf einer sichtbaren Fläche und ist gross genug, nichts anderes sieht so aus, kein Text liegt über einem anderen, nichts ist grell, und kein Bildschirm ist überladen.

## Schrift

`schrift.woff2` ist ein verkleinerter Auszug aus Mona Sans, derselben Schrift wie in der App, aber mit den schmalen Breiten für die Übungsnamen. Im Stil heisst sie „Satz Sans“. Lizenz: `SCHRIFT-LIZENZ.txt` (SIL Open Font License 1.1).
