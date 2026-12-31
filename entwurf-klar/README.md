# Entwurf „Klar“

Ein anderes Aussehen für „Satz für Satz“, zum Anschauen. **Die App selbst (`../satz-fuer-satz.html`) ist davon nicht betroffen.**

Die Idee: **Jeder Satz ist ein Strich, und der Tag ist eine Karte.** Upper ist eine blaue Karte, Lower eine orange. Auf der Startseite liegen beide übereinander wie in einer Brieftasche.

Die erste Fassung (Commit 5662ac3) war fast nur schwarz und grau. Das Training kam gut an, der erste Bildschirm wirkte fade, und jeder Tipp setzte alles schlagartig neu hin. Darum tragen jetzt Karten die Farbe, und was sich ändert, gleitet. Der kräftige Entwurf `../entwurf-farblicht` bleibt als Reserve liegen.

Die Regeln:

- **Jeder Satz ist ein Strich**, überall gleich gezeichnet. Voll heisst gemacht, rot nicht geschafft, gedämpft noch offen. Der Satz, der als Nächstes kommt, ist etwas heller.
- **Kräftige Farbe trägt pro Bildschirm eine Karte**, die des Tages. Alles andere ist dunkel und nur leicht getönt. Auf der Karte ist jeder Text weiss und gut lesbar, auch der kleine.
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

Zwei Dinge aus der App gibt es hier nicht mehr: „+15“ nach dem Ende der Pause und die Liste der letzten drei Male unter dem Verlauf.

Quer gehalten steht links, was man anschaut, und rechts stehen die Knöpfe.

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
| `ansichten.js` | die Striche, die Karten und die fünf Ansichten |
| `bewegung.js` | setzt einen neuen Bildschirm ein, ohne ihn neu zu bauen: gleicht nur ab, was sich geändert hat, und lässt es gleiten. Auch Fenster, Aufklappen und der Druck auf eine Taste |
| `mehr.js` | das Fenster hinter „⋯“ |
| `pause.js` | Restzeit und der Hauptknopf, der sich auflädt |
| `beispiel.js` | erfundene Trainings für die Vorschau |

## Tests

Nach dem Bauen, aus diesem Ordner: `node --test tests/*.test.js`

- `training.test.js` und `bedienung.test.js`: wie bei der App, angepasst an die neuen Wege
- `speicher.test.js`: Speicher und Cloud, dieselben Tests wie bei der App
- `aussehen.test.js`: geht durch alle Ansichten, macht Bilder und misst darin nach. Jede Übung hat überall einen Strich pro Satz in der richtigen Farbe. Beide Karten sind auf jeder Bildschirmgrösse zu sehen, ohne zu scrollen. Alles Antippbare liegt auf einer sichtbaren Fläche und ist gross genug. Kein Text liegt über einem anderen oder ist zu blass, höchstens eine Karte ist kräftig, und kein Bildschirm ist überladen.
- `bewegung.test.js`: hält den Bildschirm mitten in jeder Bewegung an. Nichts steht doppelt da, nichts kommt von weit her, jeder Tipp trifft schon das Neue, und danach steht genau das da, was frisch gezeichnet dastehen würde.

## Schrift

`schrift.woff2` ist ein verkleinerter Auszug aus Mona Sans, derselben Schrift wie in der App, aber mit den schmalen Breiten für die Übungsnamen. Im Stil heisst sie „Satz Sans“. Lizenz: `SCHRIFT-LIZENZ.txt` (SIL Open Font License 1.1).
