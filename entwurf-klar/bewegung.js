/* ---------- Bewegung ---------- */
/* Wird bei jedem Tipp der ganze Bildschirm neu hingesetzt, springt alles. Hier bleibt jedes Element stehen und bekommt nur, was sich geändert hat.
   So gleitet es weich von einem Zustand in den nächsten. Bewegt werden fast nur Lage und Deckkraft, das bleibt auch auf langsamen Handys flüssig. */
const ruhig = matchMedia('(prefers-reduced-motion: reduce)'), WEICH = 'cubic-bezier(.2,.8,.2,1)', GLEIT = 'cubic-bezier(.32,.72,0,1)';

/* Woran man erkennt, dass ein neues Element dasselbe ist wie ein altes. Bei Strichen und Zeilen sagt die Klasse nur, in welchem Zustand sie sind.
   Was gerade ausklingt, ist nie dasselbe: Sonst verschwände mit ihm auch das Neue. */
const kennung = el => el.nodeType !== 1 ? el.nodeName : el.matches('.geist') ? 'geist' : el.dataset.k || `${el.localName}${/^(i|li)$/.test(el.localName) ? '' : '.' + (el.classList[0] || '')}:${el.dataset.a || ''}`;
function angleichen(alt, neu) {
  if (alt.nodeType !== 1) { if (alt.data !== neu.data) alt.data = neu.data; return; }
  for (const {name} of [...alt.attributes]) if (!neu.hasAttribute(name)) alt.removeAttribute(name);
  for (const {name, value} of neu.attributes) if (alt.getAttribute(name) !== value) alt.setAttribute(name, value);
  /* <claude-share> füllt Claude selbst. */
  if (alt.localName.includes('-')) return;
  inhalt(alt, neu);
  if (alt.matches('input:not([type="file"]), select') && alt.value !== neu.value) alt.value = neu.value;
}
function inhalt(alt, neu) {
  const frei = [...alt.childNodes];
  const paare = [...neu.childNodes].map(k => { const wer = kennung(k), i = frei.findIndex(x => kennung(x) === wer); return [k, i < 0 ? null : frei.splice(i, 1)[0]]; });
  for (const k of frei) k.remove();
  let stelle = alt.firstChild;
  for (const [k, gleich] of paare) {
    if (!gleich) { alt.insertBefore(k, stelle); continue; }
    angleichen(gleich, k);
    if (gleich === stelle) stelle = stelle.nextSibling; else alt.insertBefore(gleich, stelle);
  }
}

/* Was ausklingt, ist nur noch ein Bild: Wer tippt, trifft schon das Neue. */
function vergeistern(el) {
  for (const x of [el, ...el.querySelectorAll('[id], [data-a], [data-ex], claude-share')]) {
    if (x.localName === 'claude-share') { x.remove(); continue; }
    for (const name of ['id', 'data-a', 'data-ex']) x.removeAttribute(name);
  }
  el.classList.add('geist'); el.inert = true; el.setAttribute('aria-hidden', 'true');
  return el;
}
/* translate, nicht transform: So kommt die Bewegung zu der Lage dazu, die ein Element ohnehin hat. */
const ausblenden = (el, bis = 'none', ms = 110) => el.animate([{opacity:1, translate:'none'}, {opacity:0, translate:bis}], {duration:ms, easing:'ease-out', fill:'forwards'});
const danachWeg = (lauf, el) => lauf.finished.then(() => el.remove(), () => el.remove());
/* Das Neue kommt ein kleines Stück aus der Richtung, in die man geht, eins nach dem anderen. */
const eintreten = (teile, von) => teile.forEach((el, i) => el.animate([{opacity:0, translate:von}, {opacity:1, translate:'none'}], {duration:300, delay:70 + i * 18, easing:WEICH, fill:'backwards'}));

/* Eine andere Übung und ein anderer Bereich kommen von rechts oder links, ein Training öffnet sich von unten.
   Hier steht, was dabei neu hereinkommt. Alles andere bleibt stehen und klingt auch nicht aus (oben im Stil), sonst stünde es kurz doppelt da. */
const TIEFE = {home:0, stats:0, plan:0, train:1, summary:2}, BEREICHE = ['home', 'stats', 'plan'];
const NEU = {uebung:'#main, .pult>:is(.saetze, .alert, .eingabe), .anzeige.o .zahl', bereich:'.top h1, #main, .dock>*', tiefe:'.top, .leiste, #main, .dock>*, .tabs'};
function richtung(von, nach) {
  if (von.view === nach.view) return ['uebung', Math.sign(nach.nr - von.nr), 0];
  const hoch = Math.sign(TIEFE[nach.view] - TIEFE[von.view]);
  return hoch ? ['tiefe', 0, hoch] : ['bereich', Math.sign(BEREICHE.indexOf(nach.view) - BEREICHE.indexOf(von.view)), 0];
}
/* Setzt den neuen Bildschirm ein. */
function zeichnen(html) {
  const app = $('#app'), main = $('#main'), t = document.createElement('template');
  t.innerHTML = html;
  const nach = t.content.querySelector('#main').dataset, von = main && main.dataset, wechsel = von && (von.view !== nach.view || von.nr !== nach.nr);
  if (ruhig.matches) return inhalt(app, t.content);
  const knopf = () => $('.primary', app), karten = [...app.querySelectorAll('.karte')], zahlen = () => [...app.querySelectorAll('.anzeige.o .zahl b')].map(b => [b, parseNum(b.textContent)]);
  /* Die Mitte: Sie bleibt gleich, auch wenn der Knopf gerade noch gedrückt und darum kleiner ist. */
  const ort = el => { const r = el.getBoundingClientRect(); return {x:r.left + r.width / 2, y:r.top + r.height / 2, breit:el.offsetWidth, text:$('span', el).textContent}; };
  const alt = knopf() && ort(knopf()), vorher = zahlen(), uhr = $('.pause .anzeige.p', app);
  let geist, art, quer, hoch;
  if (wechsel) {
    [art, quer, hoch] = richtung(von, nach);
    const bild = document.createElement('template');
    bild.innerHTML = '<div class="app"></div>';
    geist = bild.content.firstChild;
    geist.innerHTML = app.innerHTML;
    document.body.append(vergeistern(geist));
    geist.classList.add(art);
    if (main.scrollTop) $('main', geist).scrollTop = main.scrollTop;
    danachWeg(ausblenden(geist, `${-12 * quer}px ${-10 * hoch}px`), geist);
  }
  inhalt(app, t.content);
  if (!main) return eintreten([...app.querySelectorAll('.woche, .stapel, .dock>*')], '0 24px');

  /* Der Hauptknopf bleibt derselbe: Er gleitet an seinen neuen Platz, und nur sein Text blendet um. */
  const b = knopf(), neu = b && ort(b), bleibt = alt && neu && Math.abs(alt.breit - neu.breit) < 9;
  if (bleibt) {
    const dx = alt.x - neu.x, dy = alt.y - neu.y;
    if (Math.abs(dx) + Math.abs(dy) > 1) b.animate([{transform:`translate(${dx}px,${dy}px)`}, {transform:'none'}], {duration:380, easing:GLEIT, composite:'add'});
    if (alt.text !== neu.text) {
      const text = $('span', b), bisher = text.cloneNode();
      bisher.textContent = alt.text;
      b.append(vergeistern(bisher));
      danachWeg(ausblenden(bisher), bisher);
      text.animate([{opacity:0}, {opacity:1}], {duration:260, delay:80, easing:'ease-out', fill:'backwards'});
    }
  }
  if (wechsel) {
    geist.classList.toggle('ohne-knopf', !!bleibt);
    return eintreten([...app.querySelectorAll(NEU[art])].filter(el => !bleibt || el !== b), `${22 * quer}px ${20 * hoch}px`);
  }
  eintreten([...app.querySelectorAll('.karte')].filter(k => !karten.includes(k)), '0 30px');
  /* Endet die Pause mit einem Tipp, klingt die Uhr aus, statt schlagartig weg zu sein. */
  if (uhr && !uhr.isConnected && $('.schau')) { $('.schau').append(vergeistern(uhr)); danachWeg(ausblenden(uhr), uhr); }
  /* Plus und Minus: Die neue Zahl rückt von unten oder oben nach. */
  zahlen().forEach(([el, n], i) => {
    const mehr = vorher[i] ? n - vorher[i][1] : 0;
    if (mehr) el.animate([{opacity:.3, transform:`translateY(${mehr > 0 ? 18 : -18}%)`}, {opacity:1, transform:'none'}], {duration:220, easing:WEICH});
  });
}

/* Ein Fenster gleitet wieder hinunter. Folgt sofort das nächste, bleibt die Fläche stehen, wird nur höher oder niedriger, und der Inhalt blendet um. */
function fensterZu() {
  const alt = $('#layer').firstElementChild;
  if (!alt) return;
  if (ruhig.matches) return alt.remove();
  const blatt = $('.sheet', alt), gescrollt = blatt.scrollTop, hoehe = blatt.offsetHeight;
  document.body.append(vergeistern(alt));
  blatt.scrollTop = gescrollt;
  const gleiten = (el, von, bis) => el.animate([{transform:`translateY(${von})`}, {transform:`translateY(${bis})`}], {duration:360, easing:GLEIT, fill:'forwards'});
  queueMicrotask(() => {
    const neu = $('#layer .sheet');
    if (!neu) return danachWeg(gleiten(blatt, 0, '100%'), alt);
    neu.style.animation = 'none';
    const mehr = neu.offsetHeight - hoehe;
    if (mehr > 0) gleiten(neu, mehr + 'px', 0);
    neu.animate([{backgroundColor:'transparent'}, {backgroundColor:getComputedStyle(neu).backgroundColor}], {duration:120});
    for (const el of neu.children) el.animate([{opacity:0}, {opacity:1}], {duration:260, delay:80, easing:'ease-out', fill:'backwards'});
    for (const el of blatt.children) ausblenden(el);
    danachWeg(gleiten(blatt, 0, Math.max(0, -mehr) + 'px'), alt);
  });
}

/* Auf- und Zuklappen gleitet. Wer mitten in der Bewegung nochmals tippt, dreht sie um. */
function klappen(det, auf) {
  const innen = $('.innen', det), {paddingTop, paddingBottom} = getComputedStyle(innen), halb = det.lauf && innen.offsetHeight + 'px';
  const zu = {height:'0px', paddingTop:'0px', paddingBottom:'0px', opacity:0};
  if (det.lauf) det.lauf.cancel();
  if (auf) det.open = true;
  det.classList.toggle('zu', !auf);
  const offen = {height:innen.offsetHeight + 'px', paddingTop, paddingBottom, opacity:1}, start = Object.assign({}, auf ? zu : offen, halb ? {height:halb} : {});
  const lauf = det.lauf = innen.animate([start, auf ? offen : zu], {duration:340, easing:GLEIT});
  lauf.finished.then(() => { det.lauf = null; det.classList.remove('zu'); if (!auf) det.open = false; }, () => {});
}
document.addEventListener('click', e => {
  const kopf = e.target.closest('summary');
  if (!kopf || ruhig.matches) return;
  e.preventDefault();
  const det = kopf.parentElement;
  klappen(det, !det.open || det.classList.contains('zu'));
});

/* Eine gedrückte Taste gibt ein wenig nach und federt weich zurück. Safari zeigt das auf dem iPhone von sich aus nicht, darum von Hand. */
let druck = null;
const loslassen = () => { if (druck) druck.classList.remove('druck'); druck = null; };
document.addEventListener('pointerdown', e => { loslassen(); druck = e.target.closest('button:not(:disabled), .taste, summary'); if (druck) druck.classList.add('druck'); }, {passive:true});
for (const art of ['pointerup', 'pointercancel']) document.addEventListener(art, loslassen, {passive:true});

