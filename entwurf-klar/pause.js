/* Die Ziffern der Sekunden sind alle gleich breit, sonst wackelt die Zeit beim Zählen. */
const ziffern = t => t.replace(/\d(?!.*:)/g, '<i>$&</i>');
/* In der Pause steht die Restzeit in der Anzeige. Der Hauptknopf lädt sich dabei von links nach rechts auf (--p von 0 bis 1). */
function paintRest() {
  const a = S.active.v, box = $('#rest'), home = $('#restHome');
  if (!box && !home) return;
  if (!restOn(a)) {
    if (home) return home.remove();
    box.classList.remove('pause'); box.removeAttribute('id');
    return;
  }
  const r = a.rest, ms = Math.max(0, r.end - Date.now()), left = Math.ceil(ms / 1000);
  if (home) { home.innerHTML = left ? 'Pause: noch ' + ziffern(mmss(left)) : 'Pause vorbei'; return; }
  /* Am Ende der Pause wechseln die Knöpfe ihre Aufgabe. Ein Tipp in diesem Moment soll nicht den falschen treffen. */
  if (!left && box.classList.contains('pause')) {
    for (const el of box.querySelectorAll('.anzeige, .fuss')) { el.inert = true; setTimeout(() => { el.inert = false; }, 650); }
  }
  box.classList.toggle('pause', left > 0);
  $('#restTime').innerHTML = ziffern(mmss(left));
  box.style.setProperty('--p', left ? 1 - Math.min(1, ms / 1000 / r.total) : 1);
}
