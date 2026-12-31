# Satz für Satz

Trainings-App fürs Handy: Upper/Lower-Plan, pro Satz ein Tipp, automatische Steigerung, Pausentimer, Übersicht.

Die ganze App steckt in **`satz-fuer-satz.html`**, daneben liegt nur ihre Schrift `schrift.woff2`. Zum Ausprobieren die Datei im Browser öffnen: Sie speichert dann nur auf diesem Gerät. Als Claude-Artefakt speichert sie zusätzlich in der Cloud.

Im Ordner `entwurf-farblicht` liegt als Reserve ein kräftigerer Entwurf für ein anderes Aussehen. Er ist nicht Teil der App.

## Aussehen

Jeder Satz ist ein Strich, und der Tag ist eine Karte. Upper ist eine blaue Karte, Lower eine orange. Auf der Startseite liegen beide übereinander wie in einer Brieftasche.

- **Ein Strich pro Satz**, überall gleich gezeichnet. Voll heisst gemacht, rot nicht geschafft, gedämpft noch offen. Der Satz, der als Nächstes kommt, ist etwas heller.
- **Kräftige Farbe trägt pro Bildschirm eine Karte**, die des Tages. Alles andere ist dunkel und nur leicht getönt.
- **Hell ist pro Bildschirm nur der Hauptknopf.**
- **Nichts springt.** Was gleich bleibt, bleibt stehen. Was sich ändert, gleitet kurz an seinen Platz, nie länger als eine halbe Sekunde. Wer auf dem Handy „Bewegung reduzieren“ eingestellt hat, sieht keine Bewegung.

| Bildschirm | Zu sehen | Einen Tipp entfernt |
|---|---|---|
| Start | die Woche mit dem Streak, Upper und Lower als zwei Karten, auf der gewählten alle Übungen mit Strichen und Gewicht, der Hauptknopf. Läuft ein Training: „Weitermachen“, „Speichern“ und „Verwerfen“ | die andere Karte |
| Training | oben alle Übungen mit Namen und Strichen, darunter die aktuelle mit Notiz, ihre Sätze, die Anzeige mit Gewicht und Wiederholungen, der Hauptknopf | hinter „⋯“: letztes Mal, Video, Notiz, Gewicht, gemachte Sätze ändern, später machen |
| Pause | dasselbe, nur zeigt die Anzeige die Restzeit, mit −15 und +15. Der Hauptknopf lädt sich von links nach rechts auf | |
| Nach dem Training | wie viele Sätze in wie vielen Minuten, jeder Satz als Strich, was beim nächsten Mal dran ist | eine Übung anders werten |
| Übersicht | drei Zahlen, der Verlauf einer Übung, die letzten Trainings | die Sätze eines Trainings, und im Verlauf jeder einzelne Tag |
| Plan | jede Übung mit Strichen und dem, was als Nächstes dran ist | alle Zahlen einer Übung, die vier Einstellungen |

Quer gehalten steht links, was man anschaut, und rechts stehen die Knöpfe. Klemmt das Speichern, steht das auf jedem Bildschirm oben.

## Tests

`npm test` spielt die Abläufe in einem echten Browser (Chromium) durch, mit gestellter Uhr und nachgebauter Cloud.

| Datei | Prüft |
|---|---|
| `tests/training.test.js` | Steigerung, Rückgängig, Pausentimer, Wochenplan |
| `tests/speicher.test.js` | Gerätespeicher, Cloud, kein Netz, mehrere Geräte, Sicherung |
| `tests/bedienung.test.js` | Eingaben, Bildschirmsperre, Platz auf kleinen Handys |
| `tests/aussehen.test.js` | Geht durch alle Ansichten, macht Bilder und misst nach: ein Strich pro Satz in der richtigen Farbe, beide Karten ohne Scrollen zu sehen, alles Antippbare sichtbar und gross genug, kein Text zu blass oder verdeckt, kein Bildschirm überladen |
| `tests/bewegung.test.js` | Hält den Bildschirm mitten in jeder Bewegung an: nichts steht doppelt da, jeder Tipp trifft schon das Neue, und am Ende steht genau das da, was frisch gezeichnet dastehen würde |

Einmalig vorher `npm install` und `npx playwright install chromium`. In Claude Code im Web ist beides schon da.

## Beim Ändern beachten

- **Datenformat beibehalten**, sonst gehen alte Einträge verloren. Im Gerätespeicher liegt alles unter `satz-fuer-satz-v1`, in der Cloud gibt es ein Dokument `state` und pro Monat eines `log-JJJJ-MM`.
- Jedes Feld hat einen Zeitstempel `u`, der neuere Stand gewinnt. Gelöschte Trainings bleiben als Vermerk mit `del` stehen.
- Claude lässt den Bildschirm nicht wach halten. Die App sagt darum in den ersten drei Trainings, dass man die automatische Sperre länger einstellen soll.
- Die App baut einen Bildschirm nicht neu auf, sie gleicht nur ab, was sich geändert hat (`zeichnen`). Teile, die man wiedererkennen soll, tragen darum einen festen Namen (`data-k`).
- `schrift.woff2` muss neben der App liegen. Fehlt sie oder lädt sie zu langsam, nimmt die App die Schrift des Geräts.
- Übungen nicht aus `DEF` entfernen, auch wenn sie nicht mehr im Plan sind: Alte Trainings brauchen den Namen.

## Schrift

`schrift.woff2` („Satz Sans“) ist ein verkleinerter und umbenannter Auszug aus [Mona Sans](https://github.com/github/mona-sans), Lizenz SIL OFL 1.1, siehe `SCHRIFT-LIZENZ.txt`.
