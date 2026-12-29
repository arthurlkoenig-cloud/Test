# Entwurf „Licht“

Ein anderes Aussehen für „Satz für Satz“, zum Anschauen. **Die App selbst (`../satz-fuer-satz.html`) ist davon nicht betroffen.**

Schwarzer Grund, Licht heisst gemacht: auf der Startseite ein Licht pro Training der Woche, im Training eines pro Satz. Upper leuchtet kalt, Lower warm, nicht geschaffte Sätze rot. Sonst gibt es keine Farbe.

- Im Training stehen oben immer alle Übungen mit Namen, auch wenn man scrollt. Antippen wechselt die Übung.
- Darunter steht alles bei jeder Übung am selben Ort: Name, Sätze, Notiz, eine grosse Zeile, Hauptknopf.
- Die grosse Zeile zeigt „40 kg × 7“ und in der Pause die Restzeit. Der Hauptknopf lädt sich in der Pause wieder auf.
- Selten Gebrauchtes liegt hinter „⋯“: Video, Notiz, Gewicht, „Später machen“.

## Bauen

`python3 bau.py ../satz-fuer-satz.html` nimmt die App, tauscht nur das Aussehen aus und schreibt zwei Dateien:

| Datei | Inhalt |
|---|---|
| `vorschau.html` | mit erfundenen Beispieldaten. Speichert nichts, liest nichts, keine Cloud |
| `app.html` | die ganze App im neuen Aussehen, gleiche Logik und gleiches Datenformat |

Beide brauchen `schrift.woff2` im selben Ordner. Bricht der Bau ab, hat sich in der App eine Stelle geändert, die er austauscht.

## Tests

Nach dem Bauen, aus diesem Ordner:

- `node --test tests/*.test.js`: Training und Bedienung, angepasst an die neuen Texte und Knöpfe
- `APP_HTML=$PWD/app.html node --test ../tests/speicher.test.js`: Speicher und Cloud, unverändert

## Schrift

`schrift.woff2` ist ein verkleinerter Auszug aus Mona Sans und heisst hier „Satz Sans“, weil die Lizenz den Namen „Mona“ für das Original reserviert. Lizenz: `SCHRIFT-LIZENZ.txt` (SIL Open Font License 1.1).
