/* Die Ziffern der Sekunden sind alle gleich breit, sonst wackelt die Zeit beim Zählen. */
const ziffern = t => t.replace(/\d(?!.*:)/g, '<i>$&</i>');
/* Wie viel von der Pause noch bleibt, und wie weit der Hauptknopf aufgeladen ist (0 bis 1). */
const restMs = a => Math.max(0, a.rest.end - Date.now()), restLeft = a => Math.ceil(restMs(a) / 1000);
const restP = a => restLeft(a) ? 1 - Math.min(1, restMs(a) / 1000 / a.rest.total) : 1;
/* In der Pause steht die Restzeit in der Anzeige. Der Hauptknopf lädt sich dabei von links nach rechts auf (--p von 0 bis 1). */
function paintRest() {
  const a = S.active.v, box = $('#rest'), home = $('#restHome');
  if (!box && !home) return;
  if (!restOn(a)) {
    if (home) return home.remove();
    box.classList.remove('pause'); box.removeAttribute('id');
    return;
  }
  const left = restLeft(a);
  if (home) { home.innerHTML = left ? 'Pause: noch ' + ziffern(mmss(left)) : 'Pause vorbei'; return; }
  /* Am Ende der Pause wechseln die Knöpfe ihre Aufgabe. Ein Tipp in diesem Moment soll nicht den falschen treffen. */
  if (!left && box.classList.contains('pause')) {
    for (const el of box.querySelectorAll('.schau, .fuss')) { el.inert = true; setTimeout(() => { el.inert = false; }, 650); }
  }
  box.classList.toggle('pause', left > 0);
  $('#restTime').innerHTML = ziffern(mmss(left));
  box.style.setProperty('--p', restP(a));
}
