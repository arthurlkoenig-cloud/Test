# Entwurf „Farblicht“

Verbindet zwei Aussehen von „Satz für Satz“: „Licht“, so sah die App bis Commit dfc9cfa aus, und den früheren Entwurf „Farbe“ (Commit 094c3a6). Zum Anschauen. **Die App selbst (`../satz-fuer-satz.html`) ist davon nicht betroffen.**

Bauen und Testen gehen nur mit der App von damals: zuerst `git checkout dfc9cfa`.

Die Idee: **Alles ist dunkel, bis man es anmacht.**

- **Eine graue Fläche mit runden Ecken ist eine Taste.** Text allein ist nie eine.
- **Farbiges Licht heisst gewählt oder gemacht.** Upper leuchtet blau, Lower rot. Gelb heisst nicht geschafft.
- **Weisses Licht ist der eine Hauptknopf.** In der Pause ist er aus und geht am Ende wieder an.

| Aus „Licht“ | Aus „Farbe“ |
|---|---|
| schwarzer Grund, alles leuchtet statt nur bunt zu sein | Blau und Rot, wie die 20er- und die 25er-Scheibe |
| feine, breite Zahlen | Upper und Lower als zwei grosse Tasten, die zusammen einen Körper zeigen |
| die leuchtende Linie in der Übersicht | „Video“, „Notiz“ und „Später machen“ stehen offen da |
| Tasten zünden wie eine Leuchtstoffröhre | im Training oben alle Übungen als Tasten mit Namen, darunter die Sätze als Felder |

Unten im Training liegt das Pult mit Gewicht, Wiederholungen und Hauptknopf. An seiner Oberkante brennt eine Leuchtröhre quer über den Bildschirm. Beginnt die Pause, sinkt sie nach unten und steigt dann langsam wieder hoch. So sieht man auch von weitem, wie lange es noch dauert.

Quer gehalten steht die Übung links und das Pult rechts.

## Bauen

`python3 bau.py ../satz-fuer-satz.html` nimmt die App, tauscht nur das Aussehen aus und schreibt zwei Dateien:

| Datei | Inhalt |
|---|---|
| `vorschau.html` | mit erfundenen Beispieldaten. Speichert nichts, liest nichts, keine Cloud |
| `app.html` | die ganze App im neuen Aussehen, gleiche Logik und gleiches Datenformat |

Beide brauchen `schrift.woff2` im selben Ordner. Bricht der Bau ab, hat sich in der App eine Stelle geändert, die er austauscht.

| Quelle | Inhalt |
|---|---|
| `stil.css` | Farben, Licht, Tasten, Abstände |
| `figur.js` | der Körper, Muskel für Muskel gezeichnet |
| `ansichten.js` | die fünf Ansichten |
| `pause.js` | Restzeit und steigende Leuchtröhre |
| `beispiel.js` | erfundene Trainings für die Vorschau |

## Tests

Nach dem Bauen, aus diesem Ordner:

- `node --test tests/*.test.js`: Training und Bedienung, angepasst an die neuen Tasten, dazu `aussehen.test.js`. Der geht durch alle Ansichten, macht Bilder und misst darin nach: Alles Antippbare hebt sich sichtbar ab und ist gross genug, nichts anderes sieht so aus, kein Text liegt über einem anderen, und kein Schein ist abgeschnitten.
- `APP_HTML=$PWD/app.html node --test ../tests/speicher.test.js`: Speicher und Cloud, unverändert

## Schrift

`schrift.woff2` ist ein verkleinerter Auszug aus Mona Sans, derselben Schrift wie in der App, aber mit den schmalen Breiten für die Übungstasten. Im Stil heisst sie „Satz Sans“. Lizenz: `SCHRIFT-LIZENZ.txt` (SIL Open Font License 1.1).
