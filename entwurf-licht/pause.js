/* In der Pause zeigt die grosse Zahl die Restzeit, und der Hauptknopf lädt sich auf. */
function paintRest() {
  const a = S.active.v, box = $('#rest'), home = $('#restHome');
  if (!box && !home) return;
  if (!restOn(a)) {
    if (home) return home.remove();
    box.classList.remove('pause', 'los'); box.removeAttribute('id');
    return;
  }
  const r = a.rest, ms = Math.max(0, r.end - Date.now()), left = Math.ceil(ms / 1000);
  if (home) { home.textContent = left ? 'Pause: noch ' + mmss(left) : 'Pause vorbei'; return; }
  box.classList.toggle('pause', left > 0);
  box.classList.toggle('los', left === 0);
  $('#restTime').textContent = mmss(left);
  const button = $('.voll', box) && $('.primary', box);
  if (!button) return;
  button.classList.toggle('laedt', left > 0);
  button.style.setProperty('--p', left ? 1 - Math.min(1, ms / 1000 / r.total) : 1);
}
