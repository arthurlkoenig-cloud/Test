# Entwurf „Gedimmt“

Der ruhige Mix aus zwei Aussehen von „Satz für Satz“: „Licht“, so sieht die App heute aus, und „Farbe“ (Commit 094c3a6). Zum Anschauen. **Die App selbst (`../satz-fuer-satz.html`) ist davon nicht betroffen.**

Der Entwurf davor, `../entwurf-farblicht`, hat denselben Aufbau, war aber ein wenig zu flashy. Er bleibt als Reserve liegen.

Die Regeln:

- **Eine graue Fläche mit runden Ecken ist eine Taste.** Text allein ist nie eine.
- **Matte Farbe heisst gewählt oder gemacht.** Upper ist blau, Lower rot. Gelb heisst nicht geschafft.
- **Hell ist pro Bildschirm nur eines: der Hauptknopf.** Nur er hat einen Hauch von Schein.
- **Nichts flackert.** Jede Bewegung geht nur in eine Richtung und dauert höchstens eine halbe Sekunde.

| Aus „Licht“ | Aus „Farbe“ |
|---|---|
| schwarzer Grund, feine, breite Zahlen | Blau und Rot, wie die 20er- und die 25er-Scheibe |
| in der Pause lädt sich der Hauptknopf von links nach rechts auf | Upper und Lower als zwei grosse Tasten, die zusammen einen Körper zeigen |
| ein Hauch Schein um den Hauptknopf | „Video“, „Notiz“ und „Später machen“ stehen offen da |
| die helle Linie in der Übersicht | im Training oben alle Übungen als Tasten mit Namen, darunter die Sätze als Felder |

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
| `pause.js` | Restzeit und der Hauptknopf, der sich auflädt |
| `beispiel.js` | erfundene Trainings für die Vorschau |

## Tests

Nach dem Bauen, aus diesem Ordner:

- `node --test tests/*.test.js`: Training und Bedienung, angepasst an die neuen Tasten, dazu `aussehen.test.js`. Der geht durch alle Ansichten, macht Bilder und misst darin nach: Alles Antippbare hebt sich sichtbar ab und ist gross genug, nichts anderes sieht so aus, kein Text liegt über einem anderen, und nichts ist grell.
- `APP_HTML=$PWD/app.html node --test ../tests/speicher.test.js`: Speicher und Cloud, unverändert

## Schrift

`schrift.woff2` ist ein verkleinerter Auszug aus Mona Sans, derselben Schrift wie in der App, aber mit den schmalen Breiten für die Übungstasten. Im Stil heisst sie „Satz Sans“. Lizenz: `SCHRIFT-LIZENZ.txt` (SIL Open Font License 1.1).
