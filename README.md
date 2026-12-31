# Satz für Satz

Trainings-App fürs Handy: Upper/Lower-Plan, pro Satz ein Tipp, automatische Steigerung, Pausentimer, Übersicht.

Die ganze App steckt in **`satz-fuer-satz.html`**, daneben liegt nur ihre Schrift `schrift.woff2`. Zum Ausprobieren die Datei im Browser öffnen: Sie speichert dann nur auf diesem Gerät. Als Claude-Artefakt speichert sie zusätzlich in der Cloud.

In den Ordnern `entwurf-farblicht` (kräftig) und `entwurf-klar` (zwei farbige Karten, weiche Übergänge) liegen zwei Entwürfe für ein anderes Aussehen. Sie sind nicht Teil der App.

## Aussehen

Schwarzer Grund, Licht heisst gemacht: auf der Startseite ein Licht pro Training der Woche, im Training eines pro Satz. Upper leuchtet kalt, Lower warm, nicht geschaffte Sätze rot. Sonst gibt es keine Farbe.

- Im Training stehen oben immer alle Übungen mit Namen, auch wenn man scrollt. Antippen wechselt die Übung.
- Darunter steht alles bei jeder Übung am selben Ort: Name, Sätze, Notiz, eine grosse Zeile, Hauptknopf.
- Die grosse Zeile zeigt „40 kg × 7“ und in der Pause die Restzeit. Der Hauptknopf lädt sich in der Pause wieder auf.
- Selten Gebrauchtes liegt hinter „⋯“: Video, Notiz, Gewicht, „Später machen“.
- Klemmt das Speichern, steht das klein unter dem Titel.

## Tests

`npm test` spielt die Abläufe in einem echten Browser (Chromium) durch, mit gestellter Uhr und nachgebauter Cloud.

| Datei | Prüft |
|---|---|
| `tests/training.test.js` | Steigerung, Rückgängig, Pausentimer, Wochenplan |
| `tests/speicher.test.js` | Gerätespeicher, Cloud, kein Netz, mehrere Geräte, Sicherung |
| `tests/bedienung.test.js` | Eingaben, Bildschirmsperre, Platz auf kleinen Handys |

Einmalig vorher `npm install` und `npx playwright install chromium`. In Claude Code im Web ist beides schon da.

## Beim Ändern beachten

- **Datenformat beibehalten**, sonst gehen alte Einträge verloren. Im Gerätespeicher liegt alles unter `satz-fuer-satz-v1`, in der Cloud gibt es ein Dokument `state` und pro Monat eines `log-JJJJ-MM`.
- Jedes Feld hat einen Zeitstempel `u`, der neuere Stand gewinnt. Gelöschte Trainings bleiben als Vermerk mit `del` stehen.
- Claude lässt den Bildschirm nicht wach halten. Die App sagt darum in den ersten drei Trainings, dass man die automatische Sperre länger einstellen soll.
- `schrift.woff2` muss neben der App liegen. Fehlt sie oder lädt sie zu langsam, nimmt die App die Schrift des Geräts.
- Übungen nicht aus `DEF` entfernen, auch wenn sie nicht mehr im Plan sind: Alte Trainings brauchen den Namen.

## Schrift

`schrift.woff2` („Satz Sans“) ist ein verkleinerter und umbenannter Auszug aus [Mona Sans](https://github.com/github/mona-sans), Lizenz SIL OFL 1.1, siehe `SCHRIFT-LIZENZ.txt`.
