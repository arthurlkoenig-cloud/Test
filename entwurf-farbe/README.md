# Entwurf „Farbe“

Ein anderes Aussehen für „Satz für Satz“, zum Anschauen. **Die App selbst (`../satz-fuer-satz.html`) ist davon nicht betroffen.**

Eine Regel hält alles zusammen: **Was eine Fläche mit runden Ecken hat, ist ein Knopf. Alles andere ist nur Text** oder geht über die ganze Breite.

- Weiss ist der eine Hauptknopf der Ansicht. Farbe heisst gewählt oder gemacht, Gelb heisst nicht geschafft, Grau ist der Rest.
- Upper ist blau, Lower rot, wie die 20er- und die 25er-Scheibe.
- Auf der Startseite sind Upper und Lower zwei grosse Knöpfe. Zusammen zeigen sie einen Körper, an der Hüfte geteilt.
- Im Training stehen oben alle Übungen als Knöpfe mit Namen, fertige mit Haken. Die Sätze darunter sind Felder: Antippen hakt den nächsten ab und korrigiert einen gemachten.
- „Video“, „Notiz“ und „Später machen“ stehen offen da, nichts liegt mehr hinter „⋯“.
- Unten liegt das Pult, eine Farbfläche mit Gewicht, Wiederholungen und Hauptknopf. In der Pause wird es dunkel und füllt sich von unten wieder mit Farbe. So sieht man auch von weitem, wie lange es noch dauert.
- Quer gehalten steht die Übung links und das Pult rechts.

## Bauen

`python3 bau.py ../satz-fuer-satz.html` nimmt die App, tauscht nur das Aussehen aus und schreibt zwei Dateien:

| Datei | Inhalt |
|---|---|
| `vorschau.html` | mit erfundenen Beispieldaten. Speichert nichts, liest nichts, keine Cloud |
| `app.html` | die ganze App im neuen Aussehen, gleiche Logik und gleiches Datenformat |

Beide brauchen `schrift.woff2` im selben Ordner. Bricht der Bau ab, hat sich in der App eine Stelle geändert, die er austauscht.

| Quelle | Inhalt |
|---|---|
| `stil.css` | Farben, Knöpfe, Abstände |
| `figur.js` | der Körper, Muskel für Muskel gezeichnet |
| `ansichten.js` | die fünf Ansichten |
| `pause.js` | Restzeit und steigende Farbe |
| `beispiel.js` | erfundene Trainings für die Vorschau |

## Tests

Nach dem Bauen, aus diesem Ordner:

- `node --test tests/*.test.js`: Training und Bedienung, angepasst an die neuen Knöpfe, dazu `aussehen.test.js`. Der geht durch alle Ansichten und prüft die Regel von oben: Alles Antippbare hat eine sichtbare Fläche und ist gross genug, und nichts anderes sieht so aus.
- `APP_HTML=$PWD/app.html node --test ../tests/speicher.test.js`: Speicher und Cloud, unverändert

## Schrift

`schrift.woff2` ist ein verkleinerter Auszug aus Instrument Sans und heisst im Stil „Satz Grotesk“. Lizenz: `SCHRIFT-LIZENZ.txt` (SIL Open Font License 1.1).
