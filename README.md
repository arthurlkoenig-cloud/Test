# Satz für Satz

Trainings-App fürs Handy: Upper/Lower-Plan, pro Satz ein Tipp, automatische Steigerung, Pausentimer, Übersicht.

Die ganze App steckt in **`satz-fuer-satz.html`**. Zum Ausprobieren die Datei im Browser öffnen: Sie speichert dann nur auf diesem Gerät. Als Claude-Artefakt speichert sie zusätzlich in der Cloud.

Im Ordner `entwurf-licht` liegt ein Entwurf für ein anderes Aussehen. Er ist nicht Teil der App.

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
- Übungen nicht aus `DEF` entfernen, auch wenn sie nicht mehr im Plan sind: Alte Trainings brauchen den Namen.
