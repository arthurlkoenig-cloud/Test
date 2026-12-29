# Entwurf „Licht“

Ein anderes Aussehen für „Satz für Satz“, zum Anschauen. **Die App selbst (`../satz-fuer-satz.html`) ist davon nicht betroffen.**

Schwarzer Grund, jeder Satz ist eine Lichtröhre: gemacht heisst an. Upper leuchtet kalt, Lower warm, nicht geschaffte Sätze rot. Der grosse Knopf lädt sich während der Pause wieder auf.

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
