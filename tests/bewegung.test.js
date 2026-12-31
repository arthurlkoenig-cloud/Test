'use strict';
/* „es soll ein wenig meehr smooth sein wenn man was klickt nicht extrem einfach ein wenig“ hiess es über den ersten Entwurf.
   Dort setzte jeder Tipp den ganzen Bildschirm neu hin. Jetzt bleibt stehen, was gleich bleibt, und nur was sich ändert, gleitet. */
const {test, after, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const {Device, shutdown, state, local, session, months, MONDAY} = require('./harness');

let d = null;
const open = async o => (d = await Device.create(o));
afterEach(async () => {
  if (!d) return;
  assert.deepEqual(d.errors, [], 'keine Skriptfehler');
  await d.close(); d = null;
});
after(shutdown);

const VIEW = {width: 390, height: 712};
const full = () => local(state({ex: {incline: {w: 102.5}, lat: {w: null}}, memo: {incline: {v: 'Sitz 4', u: 1}}}),
  months(session(MONDAY - 86400000, 'upper', {incline: [[10, 102.5], [9, 102.5], [8, 102.5]]}), session(MONDAY - 2 * 86400000, 'lower', {abs: [[12, 40]]})));
const a = (name, v) => `[data-a="${name}"]${v == null ? '' : `[data-v="${v}"]`}`;

/* Tippt und hält alles im selben Moment an, bevor sich etwas bewegt hat. fn läuft genau dann im Browser. */
async function freeze(sel, fn = () => {}, arg) {
  await d.page.evaluate(({fn, arg}) => addEventListener('click', () => queueMicrotask(() => {
    document.getAnimations().forEach(x => x.pause());
    window.__seen = (0, eval)(`(${fn})`)(arg);
  }), {once: true}), {fn: fn.toString(), arg});
  await d.page.locator(sel).first().click();
  return d.page.evaluate(() => window.__seen);
}
const settle = () => d.wait(700);
const ghosts = () => d.page.locator('.geist').count();

/* Alle Arten von Tipps, der Reihe nach. Jeder beginnt dort, wo der vorige aufgehört hat. */
const TAPS = [
  ['Lower wählen', a('pick', 'lower')], ['Upper wählen', a('pick', 'upper')], ['Training starten', a('start')], ['mehr Wiederholungen', a('reps', 1)],
  ['Satz gemacht', a('done')], ['Pause beenden', a('rest-skip')], ['andere Übung', a('jump', 2)], ['Fenster auf', a('mehr')], ['Fenster zu', '#layer .taste:last-child'],
  ['zur Startseite', a('tab', 'home')], ['zur Übersicht', a('tab', 'stats')], ['Zeile auf', 'details.past summary'], ['Zeile zu', 'details.past summary'], ['zum Plan', a('tab', 'plan')],
  ['zurück zur Startseite', a('tab', 'home')], ['Verwerfen', a('discard')], ['doch nicht', '#layer .taste:last-child'], ['weitermachen', a('resume')],
  ['wieder zur Startseite', a('tab', 'home')], ['nochmals Verwerfen', a('discard')], ['ja, verwerfen', '#layer .bad'], ['neu starten', a('start')], ['wieder Satz gemacht', a('done')],
  ['Beenden', a('end')], ['Speichern', '#layer .primary'], ['Fertig', a('summary-ok')]
];

test('ein Tipp baut den Bildschirm nicht neu: Was gleich bleibt, ist nachher noch dasselbe Element', async () => {
  await open({storage: full(), viewport: VIEW});
  const keep = async (sel, still, where) => {
    const n = await d.page.evaluate(s => { let n = 0; document.querySelectorAll(s).forEach(el => { el.same = true; n++; }); return n; }, still);
    await d.tap(sel);
    const same = await d.page.evaluate(s => [...document.querySelectorAll(s)].filter(el => el.same).length, still);
    assert.ok(n > 0 && same === n, `${where}: ${same} von ${n} Elementen sind noch da`);
    await d.page.evaluate(() => document.querySelectorAll('*').forEach(el => { delete el.same; }));
  };
  await keep(a('pick', 'lower'), '.top, .woche, .karte, .karte *, .primary, .tabs, .tabs *', 'Lower wählen');
  await keep(a('pick', 'upper'), '.top, .woche, .karte, .karte *, .primary, .tabs, .tabs *', 'Upper wählen');
  await keep(a('start'), '.app > header, .primary', 'Training starten');
  await keep(a('reps', 1), '.app *', 'mehr Wiederholungen');
  await keep(a('done'), '.top, .leiste, .leiste *, #main, .kopf, .saetze, .saetze li, .saetze i, .schau, .anzeige.o, .primary, .fuss', 'Satz gemacht');
  await keep(a('rest-skip'), '.leiste *, .saetze i, .schau, .anzeige.o, .anzeige.o *, .primary', 'Pause beenden');
  await keep(a('jump', 2), '.top, .leiste, .leiste *, .schau, .primary, .fuss', 'andere Übung');
  await keep(a('tab', 'home'), '.app > header, .primary', 'zur Startseite');
  await keep(a('tab', 'plan'), '.top, .tabs, .tabs *', 'zum Plan');
});

test('nach jedem Tipp gleitet etwas, und nach einer halben Sekunde steht alles', async () => {
  await open({storage: full(), viewport: VIEW});
  for (const [where, sel] of TAPS) {
    const seen = await freeze(sel, () => document.getAnimations().map(x => {
      const {endTime, iterations} = x.effect.getComputedTiming(), el = x.effect.target;
      /* Was sich bewegt, statt nur auf- oder abzublenden. */
      const moves = x.transitionProperty ? /^(transform|translate)$/.test(x.transitionProperty) : x.effect.getKeyframes().some(k => [k.transform, k.translate, k.height].some(v => v && v !== 'none' && v !== 'auto'));
      return {who: `${el.localName}.${el.className.baseVal ?? el.className}${x.effect.pseudoElement || ''} ${x.transitionProperty || x.animationName || ''}`, ms: endTime, iterations, moves};
    }));
    assert.deepEqual(seen.filter(x => x.ms > 501 || x.iterations !== 1), [], `${where}: dauert zu lange`);
    assert.ok(seen.some(x => x.moves), `${where}: Nichts bewegt sich`);
    await settle();
  }
});

test('was ausklingt, ist nur noch ein Bild: Es fängt keinen Tipp ab, wird nicht vorgelesen und ist danach ganz weg', async () => {
  await open({storage: full(), viewport: VIEW});
  let most = 0;
  for (const [where, sel] of TAPS) {
    const seen = await freeze(sel, () => {
      const old = [...document.querySelectorAll('.geist')], bad = [];
      for (const el of old) if (!el.inert || el.getAttribute('aria-hidden') !== 'true' || el.id || el.querySelector('[id], [data-a], [data-ex]')) bad.push(el.className);
      for (let y = 5; y < innerHeight; y += 10) for (let x = 5; x < innerWidth; x += 20) { const hit = document.elementFromPoint(x, y); if (hit && hit.closest('.geist')) bad.push(`${x}/${y} trifft ${hit.className}`); }
      return {n: old.length, bad};
    });
    assert.deepEqual(seen.bad, [], where); most += seen.n;
    await settle();
    assert.equal(await ghosts(), 0, `${where}: Danach ist noch ein Bild übrig`);
  }
  assert.ok(most >= 10, `${most} Bilder klangen aus`);
});

test('nichts steht doppelt da: Leiste, Kopf und Hauptknopf sind auch mitten im Übergang nur einmal zu sehen', async () => {
  await open({storage: full(), viewport: VIEW});
  for (const [where, sel] of TAPS) {
    const twice = await freeze(sel, () => {
      const seen = s => [...document.querySelectorAll(s)].filter(el => el.checkVisibility({visibilityProperty: true})).length;
      const change = document.querySelector('.app.geist'), same = change ? change.classList.contains('uebung') ? ['.top', '.leiste', '.schau > .p', '.app .primary'] : change.classList.contains('bereich') ? ['.tabs', '.app .primary'] : ['.app .primary'] : ['.app .primary', '.tabs', '.leiste'];
      return same.filter(s => seen(s) > 1);
    });
    assert.deepEqual(twice, [], where);
    await settle();
  }
});

/* Beim ersten Anlauf lag nach dem Verwerfen die Karte von Lower kurz über der Liste von Upper und sprang dann hinunter. */
test('nichts kommt von weit her: Was neu erscheint, steht schon fast an seinem Platz', async () => {
  await open({storage: full(), viewport: VIEW});
  const parts = '.top, .woche, .stapel, .karte, .leiste, #main, .saetze, .schau, .primary, .fuss > *, .tabs, .gruppe';
  for (const [where, sel] of TAPS) {
    if (/wählen/.test(where)) { await d.tap(sel); continue; }      // Dort gleitet die Karte mit Absicht über die ganze Höhe
    await freeze(sel, parts => { for (const el of document.querySelectorAll(parts)) if (!el.closest('.geist, #layer')) { const b = el.getBoundingClientRect(); el.from = [b.left, b.top]; } }, parts);
    await settle();
    const far = await d.page.evaluate(parts => [...document.querySelectorAll(parts)].filter(el => el.from && el.checkVisibility()).map(el => {
      const b = el.getBoundingClientRect(), [x, y] = el.from; delete el.from;
      return [el.className, Math.round(Math.max(Math.abs(b.left - x), Math.abs(b.top - y)))];
    }).filter(([name, way]) => way > (name === 'primary' ? 130 : 45)), parts);
    assert.deepEqual(far, [], where);
  }
});

test('nach jedem Tipp steht genau das da, was frisch gezeichnet dastehen würde', async () => {
  await open({storage: full(), viewport: VIEW});
  /* Merkt sich, was die App zuletzt zeichnen wollte. */
  await d.page.evaluate(() => {
    const {get, set} = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    Object.defineProperty(HTMLTemplateElement.prototype, 'innerHTML', {configurable: true, get, set(v) { if (v.includes('id="main"')) window.__html = v; set.call(this, v); }});
  });
  const compare = async where => {
    const [now, fresh] = await d.page.evaluate(() => {
      const clean = root => {
        const box = root.cloneNode(true);
        /* Was ausklingt, gehört nicht mehr dazu. Die laufende Uhr und die Pause setzt paintRest(), das Auf- und Zuklappen der Browser. */
        for (const el of box.querySelectorAll('.geist')) el.remove();
        for (const el of box.querySelectorAll('#restTime, #restHome')) el.textContent = '';
        for (const el of box.querySelectorAll('details')) el.open = false;
        for (const el of box.querySelectorAll('[style]')) { if (el.id === 'rest') el.removeAttribute('style'); else if (!el.getAttribute('style')) el.removeAttribute('style'); }
        for (const el of box.querySelectorAll('*')) { el.removeAttribute('inert'); el.classList.remove('pause', 'zu', 'druck'); if (!el.getAttribute('class')) el.removeAttribute('class'); else el.setAttribute('class', [...el.classList].join(' ')); }
        return box.innerHTML.replace(/\s+/g, ' ').split(/(?=<[a-z])/);
      };
      const t = document.createElement('div'); t.innerHTML = window.__html;
      return [clean(document.querySelector('#app')), clean(t)];
    });
    assert.deepEqual(now, fresh, where);
    const fields = await d.page.evaluate(() => [...document.querySelectorAll('#app input:not([type="file"])')].filter(el => el.value !== el.getAttribute('value')).map(el => el.id));
    assert.deepEqual(fields, [], `${where}: Felder zeigen etwas anderes`);
  };
  for (const [where, sel] of TAPS) { await d.tap(sel); await compare(where); }
  /* Auch wenn der nächste Tipp mitten in die Bewegung fällt. Nur die Uhr der App geht weiter, sonst wehrt sie den Doppeltipp ab. */
  await d.act('start');
  let most = 0;
  for (const sel of [a('jump', 3), a('jump', 5), a('jump', 0), a('done'), a('rest-skip'), a('done'), a('undo'), a('jump', 6), a('tab', 'home'), a('tab', 'plan'), a('tab', 'stats'), a('tab', 'home'), a('resume')]) {
    most = Math.max(most, await d.page.evaluate(s => { document.querySelector('#app').querySelector(s).click(); return document.querySelectorAll('.geist').length; }, sel));
    await d.page.clock.runFor(700); await compare(`schnell hintereinander, nach ${sel}`);
  }
  assert.ok(most > 1, 'die Tipps fielen in die laufende Bewegung');
  await settle(); await compare('schnell hintereinander'); assert.equal(await ghosts(), 0);
});

test('wer nach der Pause gleich den nächsten Satz abhakt, sieht die neue Uhr', async () => {
  await open({storage: full(), viewport: VIEW});
  await d.act('start'); await d.act('done');
  /* Die Uhr der beendeten Pause klingt aus, statt schlagartig zu verschwinden. */
  const clock = await freeze(a('rest-skip'), () => { const el = document.querySelector('.schau > .geist'); return el && {seen: el.checkVisibility({visibilityProperty: true}), opacity: getComputedStyle(el).opacity, text: el.innerText.replace(/\s+/g, ' ')}; });
  assert.ok(clock && clock.seen && clock.opacity === '1' && /^2:\d\d Danach/.test(clock.text), JSON.stringify(clock));
  await d.page.evaluate(() => document.getAnimations().forEach(x => x.play()));
  await d.page.locator(a('done')).click(); await settle();
  assert.match(await d.text('#restTime'), /^2:\d\d$/);
  assert.equal(await ghosts(), 0);
});

test('wer schnell weitertippt, muss auf keine Bewegung warten: Jeder Tipp zählt und trifft das Neue', async () => {
  await open({storage: local(state()), viewport: VIEW});
  /* Mit der Maus an einer festen Stelle, ohne auf Ruhe zu warten. */
  const quick = async (sel, times = 1) => { const b = await d.page.locator(sel).first().boundingBox(); for (let i = 0; i < times; i++) await d.page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  await quick(a('tab', 'stats')); await quick(a('tab', 'plan'));
  assert.equal(await d.text('h1'), 'Plan');
  await quick(a('tab', 'home')); await quick(a('pick', 'lower')); await quick(a('pick', 'upper')); await quick(a('pick', 'lower'));
  assert.match(await d.page.locator('.app:not(.geist) .primary > span:not(.geist)').innerText(), /Lower starten/);
  await d.act('start'); await quick(a('reps', 1), 7);
  assert.equal(await d.page.locator('.app:not(.geist) .anzeige.o .feld:last-child .zahl b').innerText(), '15');
  await settle(); assert.equal(await ghosts(), 0);
});

test('von einem Fenster ins nächste bleibt die Fläche stehen und der Grund dunkel', async () => {
  await open({storage: full(), viewport: VIEW});
  await d.act('start'); await d.act('mehr');
  const dark = () => getComputedStyle(document.querySelector('#layer'), '::before').opacity;
  assert.equal(await d.page.evaluate(dark), '0.72');
  const before = (await d.page.locator('.sheet').boundingBox()).y;
  const seen = await freeze('#layer .taste:has-text("Notiz")', () => ({
    dark: getComputedStyle(document.querySelector('#layer'), '::before').opacity,
    tops: [...document.querySelectorAll('.sheet')].map(el => Math.round(el.getBoundingClientRect().top)),
    solid: [...document.querySelectorAll('.sheet')].some(el => getComputedStyle(el).backgroundColor.startsWith('rgb('))
  }));
  assert.equal(seen.dark, '0.72'); assert.ok(seen.solid, 'eine Fläche ist immer deckend');
  assert.ok(seen.tops.length === 2 && Math.abs(Math.min(...seen.tops) - before) <= 1, `Oberkanten im Moment des Wechsels: ${seen.tops}, vorher ${before}`);
  await settle(); assert.equal(await d.page.locator('.sheet').count(), 1);
  /* Geht das letzte Fenster zu, gleitet es hinunter, und der Grund wird wieder hell. */
  const down = await freeze('#layer .taste:last-child', () => document.getAnimations().map(x => x.effect.target.className + ' ' + (x.transitionProperty || x.effect.getKeyframes().at(-1).transform)));
  assert.ok(down.includes('sheet translateY(100%)') && down.some(x => x.trim() === 'opacity'), down.join(', '));
  await settle(); assert.equal(await d.page.evaluate(dark), '0'); assert.equal(await d.page.locator('.sheet').count(), 0);
});

test('Auf- und Zuklappen lässt sich mitten in der Bewegung umkehren, ohne dass etwas springt', async () => {
  await open({storage: full(), viewport: VIEW});
  await d.act('tab', 'plan');
  const row = 'details[data-ex="ohp"]', high = () => d.page.evaluate(s => document.querySelector(s + ' .innen').getBoundingClientRect().height, row), half = () => d.page.evaluate(() => document.getAnimations().forEach(x => { if (x.effect.target.matches('.innen')) { x.pause(); x.currentTime = 60; } }));
  await d.page.locator(row + ' summary').click(); await half();
  const before = await high();
  await d.page.locator(row + ' summary').click(); await d.page.evaluate(() => document.getAnimations().forEach(x => { if (x.effect.target.matches('.innen')) { x.pause(); x.currentTime = 0; } }));
  const turned = await high();
  await settle();
  assert.equal(await d.page.locator(row).getAttribute('open'), null, 'wieder zu');
  await d.tap(row + ' summary'); assert.notEqual(await d.page.locator(row).getAttribute('open'), null, 'und wieder auf');
  const whole = await high();
  assert.ok(before > 20 && before < whole - 20 && Math.abs(before - turned) < 2, `mitten drin ${before}, beim Umkehren ${turned}, ganz offen ${whole}`);
});

test('eine gedrückte Taste gibt ein wenig nach', async () => {
  await open({storage: full(), viewport: VIEW});
  const press = async sel => {
    const {x, y, width, height} = await d.page.locator(sel).first().boundingBox();
    await d.page.mouse.move(x + width / 2, y + height / 2); await d.page.mouse.down(); await d.settle();
    const small = await d.page.locator(sel).first().boundingBox();
    await d.page.mouse.move(2, 2); await d.page.mouse.up(); await d.settle();
    return [small.width / width, (await d.page.locator(sel).first().boundingBox()).width / width];
  };
  for (const sel of ['.primary', '.tabs button']) { const [down, up] = await press(sel); assert.ok(down > 0.9 && down < 0.98 && Math.abs(up - 1) < 0.001, `${sel}: ${down}, danach ${up}`); }
  await d.act('start');
  for (const sel of ['.primary', '.fuss .taste', '.chip', '.top .taste']) { const [down, up] = await press(sel); assert.ok(down > 0.9 && down < 0.98 && Math.abs(up - 1) < 0.001, `${sel}: ${down}, danach ${up}`); }
});

test('wer auf dem Handy weniger Bewegung eingestellt hat, sieht keine', async () => {
  await open({storage: full(), viewport: VIEW});
  await d.page.emulateMedia({reducedMotion: 'reduce'});
  for (const [where, sel] of TAPS) {
    const seen = await freeze(sel, () => ({moves: document.getAnimations().length, old: document.querySelectorAll('.geist').length}));
    assert.deepEqual(seen, {moves: 0, old: 0}, where);
    await settle();
  }
  assert.equal(await d.page.locator('main[data-view="home"]').count(), 1);
});
