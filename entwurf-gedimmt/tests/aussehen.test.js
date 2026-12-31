'use strict';
/* Das neue Aussehen hat drei Regeln. Antippen kann man, was auf einer grauen Fläche liegt, und Zusammengehöriges teilt sich eine Fläche.
   Es bleibt ruhig: matte Farben, ein Hauch Schein nur um den Hauptknopf, kein Flackern.
   Und es bleibt aufgeräumt: Zu sehen ist nur, was man gerade braucht. */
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

/* Ein Stand, in dem jede Art von Knopf vorkommt: Notiz, leichterer Vorschlag, fehlendes Startgewicht, vergangene Trainings.
   Dazu die längsten Einträge, die es geben kann: vier Sätze, zwei Gewichte, lange Namen. */
const full = () => local(
  state({ex: {incline: {w: 102.5, reps: 10, fails: 3, deload: 92.5}, lat: {w: null}}, memo: {incline: {v: 'Sitz 4', u: 1}}}),
  months(session(MONDAY - 86400000, 'upper', {incline: [[10, 102.5], [9, 102.5], [8, 102.5]]}), session(MONDAY - 2 * 86400000, 'lower', {abs: [[12, 40]],
    backext: [[10, 102.5], [10, 102.5], [10, 97.5]], legcurl: [[15, 112.5], [15, 112.5], [12, 107.5], [12, 107.5]]})));

/* Geht durch alle Ansichten und ruft an jeder Stelle check(name) auf. */
async function everywhere(check) {
  const sheet = async (open, name) => { await open(); await check(name); await d.cancel(); };
  await check('Start');
  await d.act('pick', 'lower'); await check('Start, Lower gewählt');
  await d.act('pick', 'upper'); await d.act('start'); await d.wait(4000); await check('Training mit Vorschlag');
  await sheet(() => d.act('mehr'), 'Fenster ⋯');
  await sheet(() => d.memo(), 'Fenster Notiz');
  await sheet(() => d.act('weight'), 'Fenster Gewicht');
  await d.act('deload-no'); await d.sets(1); await check('Pause');
  await sheet(() => d.act('mehr'), 'Fenster ⋯ in der Pause');
  await sheet(() => d.mehr('Gemachte Sätze ändern'), 'Fenster Sätze');
  await sheet(() => d.fix(0), 'Fenster Satz korrigieren');
  await d.wait(151000); await check('nach der Pause');
  await d.act('fail'); await d.wait(4000); await d.sets(1); await check('Startgewicht in der Pause');
  await d.jump('Schrägbank'); await check('Übung fertig in der Pause'); await d.ready(); await check('Übung fertig');
  await d.jump('Seitheben'); await d.sets(1); await d.jump('Bizeps'); await check('eine Übung angefangen, eine andere offen');
  await d.act('tab', 'home'); await check('Start mit laufendem Training');
  await d.act('resume'); await d.act('end'); await check('Fenster Beenden');
  await d.tap('#layer button:has-text("Alle Sätze geschafft")'); await check('Zusammenfassung');
  await d.tap('details.weiter summary'); await check('Zusammenfassung, Zeile offen');
  await d.act('summary-ok');
  await d.act('tab', 'stats'); await check('Übersicht');
  await d.tap('details.past summary'); await check('Übersicht, Training offen');
  await sheet(() => d.act('delete'), 'Fenster Löschen');
  await d.act('tab', 'plan'); await check('Plan');
  await d.tap('details[data-ex="lat"] summary'); await check('Plan, Übung offen');
  for (const [key, name] of [['steigern', 'Gewicht erhöhen'], ['ton', 'Ton'], ['regeln', 'Regeln'], ['sicherung', 'Sicherung']]) { await d.tap(`details[data-ex="${key}"] summary`); await check('Plan, ' + name + ' offen'); }
  await sheet(() => d.act('backup'), 'Fenster Sichern');
  await sheet(() => d.act('restore'), 'Fenster Einlesen');
}

/* Misst nach, was wirklich zu sehen ist: macht ein Bild der Seite und gibt es fn(px, arg) im Browser. px(x, y) ist die Farbe an dieser Stelle. */
async function measure(fn, arg) {
  await d.page.evaluate(() => document.getAnimations().forEach(x => x.finish()));
  const shot = (await d.page.screenshot()).toString('base64');
  return d.page.evaluate(async ({shot, fn, arg}) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + shot)).blob()), canvas = new OffscreenCanvas(image.width, image.height), g = canvas.getContext('2d');
    g.drawImage(image, 0, 0);
    const data = g.getImageData(0, 0, image.width, image.height).data;
    const px = (x, y) => { const i = 4 * (Math.min(image.height - 1, Math.max(0, Math.round(y))) * image.width + Math.min(image.width - 1, Math.max(0, Math.round(x)))); return [data[i], data[i + 1], data[i + 2]]; };
    return (0, eval)(`(${fn})`)(px, arg);
  }, {shot, fn: fn.toString(), arg});
}

/* Prüft jeden Knopf, der gerade ganz im Bild ist, und scrollt zum ersten, der noch fehlt. */
function lookAtButtons(px) {
  /* Farbabstand im OKLab-Raum. Die 0,05 sind das Raumlicht, das jeder Bildschirm spiegelt: Zwei fast schwarze Töne sieht man im Gym nicht auseinander. */
  const lab = c => {
    const [r, g, b] = c.map(v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) + 0.05);
    const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0514 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt);
    return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
  };
  const apart = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const root = document.querySelector('#layer .sheet') || document.querySelector('#app'), bad = [];
  let n = 0, missing = null;
  for (const el of root.querySelectorAll('button, a, summary, select, label.file, [data-a]')) {
    if (el.looked || !el.checkVisibility()) continue;
    const b = el.getBoundingClientRect(), s = getComputedStyle(el), name = (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40);
    /* Was keine eigene Farbe hat, liegt mit anderem zusammen auf einer Fläche. Fenster und Listen sind so breit wie ihre Zeilen: Dort zählt links und rechts. */
    const plain = s.backgroundImage === 'none' && /, 0\)$/.test(s.backgroundColor), group = plain ? el.closest('nav.tabs > div, .seg, .paar, .leiste, .gruppe, .wert') : el.matches('.sheet > .taste') ? el : null;
    const f = (group || el).getBoundingClientRect(), x = (f.left + f.right) / 2, y = group ? (b.top + b.bottom) / 2 : (f.top + f.bottom) / 2;
    if (plain && !group) { el.looked = true; bad.push('liegt auf keiner Fläche: ' + name); continue; }
    const free = [[b.left + 14, b.top + 4], [b.right - 14, b.bottom - 4]].every(([p, q]) => { const hit = document.elementFromPoint(p, q); return hit && (el.contains(hit) || hit.contains(el)); });
    const main = el.closest('main'), edge = main && main.getBoundingClientRect();
    if (!free || edge && (b.top < edge.top + 22 && main.scrollTop > 0 || b.bottom > edge.bottom - 28 && main.scrollTop < main.scrollHeight - main.clientHeight - 1)) { missing = missing || el; continue; }
    el.looked = true; n++;
    /* Eine eigene Fläche muss sich an mindestens drei Seiten vom Grund abheben, eine gemeinsame links und rechts von ihren Zeilen. */
    const sides = [[f.left, y, 1, 0], [f.right - 1, y, -1, 0], ...(group ? [] : [[x, f.top, 0, 1], [x, f.bottom - 1, 0, -1]])].map(([p, q, dx, dy]) => {
      const out = px(p - 3 * dx, q - 3 * dy);
      return Math.max(...[1, 4].map(k => apart(out, px(p + k * dx, q + k * dy))));
    }).sort((p, q) => q - p);
    if (!el.disabled && sides[group ? 1 : 2] < (group ? 0.0175 : 0.034)) bad.push(`kaum zu sehen (${sides.map(v => v.toFixed(3)).join(' ')}): ${name}`);
    const round = getComputedStyle(group && group !== el ? group : el);
    if (group !== el && parseFloat(round.borderTopLeftRadius) < 10) bad.push('eckig: ' + name);
    /* Der Finger trifft auch noch ein paar Pixel daneben, wenn der Knopf dort unsichtbar weiterreicht. */
    const more = Math.max(0, -2 * parseFloat(getComputedStyle(el, '::after').top) || 0);
    if (b.height + more < 44 || b.width + more < 44) bad.push(`zu klein (${Math.round(b.width)} × ${Math.round(b.height)}): ${name}`);
  }
  if (missing) missing.scrollIntoView({block: 'center'});
  return {bad, n, missing: missing && (missing.innerText || missing.tagName).trim().slice(0, 40)};
}

test('alles, was man antippen kann, hat eine eigene sichtbare Fläche und ist gross genug für den Finger', async () => {
  await open({storage: full()});
  let count = 0;
  await everywhere(async where => {
    const at = await d.page.evaluate(() => document.querySelector('#main').scrollTop);
    for (let round = 0; ; round++) {
      const {bad, n, missing} = await measure(lookAtButtons);
      assert.deepEqual(bad, [], where);
      count += n;
      if (!missing) break;
      assert.ok(round < 12, `${where}: „${missing}“ ist nie ganz zu sehen`);
    }
    await d.page.evaluate(y => { document.querySelector('#main').scrollTop = y; }, at);
  });
  assert.ok(count > 150, `${count} Knöpfe geprüft`);
});

test('nichts anderes sieht aus wie ein Knopf', async () => {
  await open({storage: full()});
  await everywhere(async where => {
    const bad = await d.page.evaluate(() => {
      const out = [], root = document.querySelector('#layer .sheet') || document.querySelector('#app');
      for (const el of root.querySelectorAll('*')) {
        if (!el.checkVisibility() || el.closest('svg')) continue;
        const s = getComputedStyle(el), b = el.getBoundingClientRect(), c = (s.backgroundColor.match(/[\d.]+/g) || []).map(Number);
        const face = s.backgroundImage !== 'none' || (c.length === 3 || c[3] > 0.05);
        if (!face || parseFloat(s.borderTopLeftRadius) < 8 || b.width < 36 || b.height < 24) continue;
        if (el.closest('button, a, summary, select, label.file, input, textarea')) continue;
        /* Gemeinsame Flächen: Auf jeder muss etwas liegen, was man antippen kann. Das Fenster klebt am Bildschirmrand. */
        if (el.matches('.sheet') || el.matches('nav.tabs > div, .seg, .paar, .leiste, .gruppe, .wert') && el.querySelector('button, summary')) continue;
        out.push(el.tagName + '.' + el.className + ' ' + el.innerText.slice(0, 30));
      }
      return out;
    });
    assert.deepEqual(bad, [], where);
  });
});

test('die Seite selbst lässt sich nie verschieben, und kein Text liegt über einem anderen', async () => {
  for (const [width, height] of [[390, 712], [320, 568]]) {
    await open({storage: full(), viewport: {width, height}});
    await everywhere(async where => {
      const bad = await d.page.evaluate(() => {
        document.getAnimations().forEach(x => x.finish());
        const out = [], main = document.querySelector('#main'), root = document.querySelector('#layer .sheet') || document.querySelector('#app');
        const shut = [...root.querySelectorAll('details:not([open])')]; shut.forEach(x => { x.open = true; });
        if (main.scrollWidth > main.clientWidth || document.documentElement.scrollWidth > innerWidth) out.push(`zu breit: ${main.scrollWidth}`);
        /* Scrollen darf nur der Inhalt, nicht der Rahmen mit Titel und Knöpfen. */
        for (const el of [document.scrollingElement, document.body, document.querySelector('#app')]) {
          el.scrollTop = 400;
          if (el.scrollTop) { out.push(`${el.tagName} rutscht um ${el.scrollTop} px`); el.scrollTop = 0; }
        }
        const texts = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), range = document.createRange();
        while (w.nextNode()) {
          const el = w.currentNode.parentElement;
          if (!w.currentNode.data.trim() || !el.checkVisibility() || el.closest('.vh, svg, option, .zeit')) continue;
          range.selectNodeContents(w.currentNode);
          for (const b of range.getClientRects()) if (b.width > 1) texts.push({t: w.currentNode.data.trim().slice(0, 30), part: el.closest('main, .dock, .top, .tabs, .leiste, .sheet'), l: b.left, r: b.right, o: b.top + b.height * 0.2, u: b.bottom - b.height * 0.2});
        }
        texts.forEach((a, i) => { for (const b of texts.slice(i + 1)) if (a.part === b.part && a.l < b.r - 1 && b.l < a.r - 1 && a.o < b.u && b.o < a.u) out.push(`„${a.t}“ über „${b.t}“`); });
        shut.forEach(x => { x.open = false; });
        return out;
      });
      assert.deepEqual(bad, [], `${width} × ${height}: ${where}`);
    });
    await d.close();
  }
  d = null;
});

test('auch in der Pause lässt sich das Gewicht für den nächsten Satz ändern', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.sets(1);
  assert.match(await d.text('.info'), /50 kg × 6/);
  await d.weight(55);
  assert.match(await d.text('.info'), /55 kg × 6/);
  assert.match(await d.text('#restTime'), /^2:2\d$/, 'die Pause läuft weiter');
  assert.equal((await d.ex('incline')).w, 55);
});

test('in der Pause lässt sich die Zeit verlängern und verkürzen', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.sets(1);
  await d.tap('[data-a="rest"][data-v="15"]:visible');
  assert.match(await d.text('#restTime'), /^2:4\d$/);
  await d.act('rest', -15); await d.act('rest', -15);
  assert.match(await d.text('#restTime'), /^2:1\d$/);
});

test('in der Pause ist der Hauptknopf aus, lädt sich mit der Zeit auf und geht am Ende wieder an', async () => {
  await open({storage: local(state())});
  await d.act('start');
  /* level: wie weit die Farbe den Knopf füllt, gemessen in einer Zeile unter der Schrift. lit: ob er weiss ist. */
  const see = () => measure(px => {
    const b = document.querySelector('.pult .primary').getBoundingClientRect(), y = b.bottom - 9, from = Math.ceil(b.left) + 30, to = Math.floor(b.right) - 30;
    let full = 0;
    for (let x = from; x < to; x++) { const [r, , blue] = px(x, y); if (blue - r > 60) full = x - b.left; }
    return {level: full / b.width, lit: Math.min(...px(b.left + 40, (b.top + b.bottom) / 2)) > 200};
  });
  const check = async (level, lit, where) => { const s = await see(); assert.ok(Math.abs(s.level - level) < 0.06 && s.lit === lit, `${where}: ${JSON.stringify(s)}`); };
  await check(0, true, 'vor dem Satz');
  await d.page.locator('.primary').click(); await d.wait(700); await check(0, false, 'Pause beginnt');
  await d.wait(75000); await check(0.5, false, 'nach der Hälfte');
  await d.wait(45000); await check(0.8, false, 'kurz vor dem Ende');
  await d.wait(30500); await check(0, true, 'Pause vorbei');
  assert.equal(await d.text('.info'), 'Satz 2 von 3');
  /* Der Übergang läuft nur einmal, nicht bei jedem Tipp danach noch einmal. */
  await d.act('reps', 1);
  assert.equal(await d.page.evaluate(() => document.querySelector('.pult .primary').getAnimations().length), 0);
});

test('der Hauptknopf steht im Training immer an derselben Stelle', async () => {
  for (const [width, height] of [[390, 712], [320, 568]]) {
    await open({storage: full(), viewport: {width, height}});
    await d.act('start');
    const spot = async () => { await d.page.evaluate(() => document.getAnimations().forEach(x => x.finish())); const b = await d.page.locator('.dock .primary').boundingBox(); return [b.x, b.y, b.width, b.height].map(Math.round).join(' '); };
    const seen = {Vorschlag: await spot()};
    await d.act('deload-no'); seen.bereit = await spot();
    await d.sets(1); seen.Pause = await spot();
    await d.wait(151000); seen['Pause vorbei'] = await spot();
    await d.sets(2); seen['Startgewicht in der Pause'] = await spot();
    await d.act('rest-skip'); seen.Startgewicht = await spot();
    await d.jump('Schrägbank'); seen['Übung fertig'] = await spot();
    assert.equal(new Set(Object.values(seen)).size, 1, `${width} × ${height}: ${JSON.stringify(seen)}`);
    await d.close();
  }
  d = null;
});

test('auf dem iPhone bleiben alle Knöpfe und Titel frei von Notch und Home-Balken', async () => {
  await open({storage: full(), viewport: {width: 390, height: 844}});
  await d.page.evaluate(() => { const s = document.documentElement.style; s.setProperty('--oben', '47px'); s.setProperty('--unten', '34px'); });
  await everywhere(async where => {
    await d.page.evaluate(() => document.getAnimations().forEach(x => x.finish()));
    const bad = await d.page.evaluate(() => [...document.querySelectorAll('.top *, .dock button, nav.tabs button, .sheet button')].filter(el => el.checkVisibility()).map(el => [el.getBoundingClientRect(), el])
      .filter(([b]) => b.width && (b.top < 47 || b.bottom > innerHeight - 34)).map(([b, el]) => `${el.innerText || el.tagName}: ${Math.round(b.top)} bis ${Math.round(b.bottom)}`));
    assert.deepEqual(bad, [], where);
  });
});

test('quer gehalten sind im Training und beim laufenden Training alle Knöpfe zu sehen', async () => {
  for (const [width, height] of [[844, 390], [667, 375]]) {
    await open({storage: full(), viewport: {width, height}});
    const lost = async where => assert.deepEqual(await d.page.evaluate(() => [...document.querySelectorAll('.dock button, .chip, .top button')].filter(el => {
      const b = el.getBoundingClientRect();
      return b.width && (b.top < 0 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth || !el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)));
    }).map(el => el.innerText)), [], `${width} × ${height}: ${where}`);
    const click = sel => d.page.evaluate(s => document.querySelector(s).click(), sel);
    await click('[data-a="start"]'); await d.wait(4000); await lost('Vorschlag');
    await click('[data-a="deload-no"]'); await d.wait(700); await lost('bereit');
    await click('.primary[data-a="done"]'); await d.wait(700); await lost('Pause');
    await d.wait(151000); await lost('Pause vorbei');
    await d.jump('Latzug'); await lost('Startgewicht');
    await d.act('tab', 'home');
    const under = await d.page.evaluate(() => { const edge = document.querySelector('.dock').getBoundingClientRect().top; return [...document.querySelectorAll('main button')].filter(el => el.getBoundingClientRect().bottom > edge).map(el => el.innerText); });
    assert.deepEqual(under, [], `${width} × ${height}: Start mit laufendem Training`);
    await d.close();
  }
  d = null;
});

test('Upper und Lower stehen ganz da, der Name hat überall Luft und berührt nie die Figur', async () => {
  const sizes = [[320, 480], [320, 568], [360, 640], [360, 740], [375, 667], [390, 664], [390, 712], [390, 760], [412, 820], [430, 860], [768, 1000], [667, 375], [844, 390]];
  await open({storage: full()});
  await d.page.evaluate(() => document.fonts.ready);
  const tiles = async count => {
    for (const [width, height] of sizes) {
      await d.page.setViewportSize({width, height});
      const list = await d.page.evaluate(() => [...document.querySelectorAll('.tag')].map(el => {
        const b = el.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(el.querySelector('b'));
        const t = range.getBoundingClientRect(); let luft = 1e9;
        /* Abstand vom Namen zum nächsten Punkt auf dem Umriss der Figur */
        for (const p of el.querySelectorAll('path')) {
          const m = p.getScreenCTM(), long = p.getTotalLength();
          for (let i = 0; i < 50; i++) { const q = p.getPointAtLength(long * i / 50).matrixTransform(m); luft = Math.min(luft, Math.hypot(Math.max(t.left - q.x, 0, q.x - t.right), Math.max(t.top + t.height * 0.12 - q.y, 0, q.y - t.bottom))); }
        }
        return {luft: Math.round(luft), ganz: b.top >= 0 && b.bottom <= document.querySelector('.dock').getBoundingClientRect().top, oben: Math.round(t.top - b.top), unten: Math.round(b.bottom - t.bottom)};
      }));
      assert.equal(list.length, count);
      for (const x of list) assert.ok(x.ganz && x.luft >= 6 && x.oben >= 5 && x.unten >= 5, `${width} × ${height}: ${JSON.stringify(list)}`);
    }
  };
  await tiles(2);
  await d.page.setViewportSize({width: 390, height: 712});
  await d.act('start'); await d.act('done'); await d.act('tab', 'home');
  await tiles(1);
});

/* „Ein wenig zu cluttered“ hiess es über die erste Fassung. Dort lagen im Training 47 Kästchen, Striche und Zeichen auf dem Bildschirm, und beim Start standen 36 Textstücke. */
test('es bleibt aufgeräumt: auf jedem Bildschirm liegt nur wenig', async () => {
  await open({storage: full(), viewport: {width: 390, height: 712}});
  const things = () => d.page.evaluate(() => {
    const seen = el => { const b = el.getBoundingClientRect(); return b.width > 2 && b.height > 2 && b.bottom > 0 && b.top < innerHeight && el.checkVisibility({visibilityProperty: true}); };
    const face = el => { const s = getComputedStyle(el); return s.backgroundImage !== 'none' || !/, 0\)$/.test(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0; };
    const all = [...document.querySelectorAll('#app *')].filter(seen), svg = all.filter(el => el.matches('svg'));
    return {formen: all.filter(el => !el.closest('svg') && el.tagName !== 'HEADER' && face(el)).length + svg.length, texte: all.filter(el => !el.closest('svg, .vh') && [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim())).length};
  });
  const seen = {Start: await things()};
  await d.act('start'); await d.act('deload-no'); seen.Training = await things();
  await d.act('done'); seen.Pause = await things();
  await d.wait(151000); seen['nach der Pause'] = await things();
  for (const [where, {formen, texte}] of Object.entries(seen)) assert.ok(formen <= 17 && texte <= 23, `${where}: ${JSON.stringify(seen)}`);
});

/* „Ein wenig zu flashy“ hiess es über den Entwurf davor. Damit es ruhig bleibt, steht das hier als Regel. */
test('nichts ist grell: matte Farben, ein Schein nur um den Hauptknopf', async () => {
  await open({storage: full()});
  await everywhere(async where => {
    /* Anteil der Bildpunkte in kräftiger Farbe (OKLab, Buntheit über 0,14). Im grellen Entwurf waren es im Training über 20 %. */
    const loud = await measure(px => {
      let n = 0, all = 0;
      for (let y = 0; y < innerHeight; y += 2) for (let x = 0; x < innerWidth; x += 2) {
        const [r, g, b] = px(x, y).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0514 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt);
        all++; if (0.2105 * l + 0.7936 * m > 0.35 && Math.hypot(1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s) > 0.14) n++;
      }
      return 100 * n / all;
    });
    assert.ok(loud < 0.5, `${where}: ${loud.toFixed(1)} % des Bildes sind grell`);
    const glow = await d.page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('body *')) for (const part of [null, '::before', '::after']) {
        const s = getComputedStyle(el, part);
        if (part && s.content === 'none') continue;
        const outer = s.boxShadow.split(/,(?![^(]*\))/).some(x => x !== 'none' && !x.includes('inset') && !/rgba\([^)]*, 0\)/.test(x));
        if (outer && !el.matches('.primary') || s.filter !== 'none' || s.textShadow !== 'none') out.push(`${el.tagName}.${el.className.baseVal || el.className}${part || ''}`);
      }
      return out;
    });
    assert.deepEqual(glow, [], where);
  });
});

test('nichts flackert: jede Bewegung geht nur in eine Richtung und dauert höchstens eine halbe Sekunde', async () => {
  await open({storage: local(state())});
  const {frames, long} = await d.page.evaluate(() => {
    const rules = [...document.styleSheets].flatMap(s => [...s.cssRules]);
    const seconds = v => Math.max(...v.split(',').map(x => parseFloat(x) * (x.includes('ms') ? 0.001 : 1)));
    return {
      frames: rules.filter(r => r instanceof CSSKeyframesRule).map(r => [r.name, [...r.cssRules].map(k => k.keyText).join(' ')]),
      long: rules.filter(r => r.style && Math.max(seconds(r.style.animationDuration || '0s'), seconds(r.style.transitionDuration || '0s')) > 0.5 || r.style && /infinite/.test(r.style.animation)).map(r => r.cssText)
    };
  });
  assert.ok(frames.length >= 4);
  assert.deepEqual(frames.filter(([, steps]) => steps !== '0%'), [], 'nur ein Anfang, danach geht es gerade ins Ziel');
  assert.deepEqual(long, []);
});

test('Gescrolltes verschwindet weich unter der Kopfzeile, ungescrollt verdeckt der Verlauf nichts', async () => {
  for (const [width, height] of [[390, 712], [320, 568]]) {
    await open({storage: full(), viewport: {width, height}});
    for (const v of ['home', 'stats', 'plan']) {
      await d.act('tab', v);
      const gap = await d.page.evaluate(() => {
        const top = document.querySelector('.top'), fade = parseFloat(getComputedStyle(top, '::after').height);
        return {fade, frei: document.querySelector('#main > *').getBoundingClientRect().top - top.getBoundingClientRect().bottom - fade};
      });
      assert.ok(gap.fade >= 8 && gap.frei >= 0, `${width} × ${height}, ${v}: ${JSON.stringify(gap)}`);
      for (let y = 8; y <= 104; y += 16) {
        await d.page.evaluate(top => { document.querySelector('#main').scrollTop = top; }, y);
        const bright = await measure(px => {
          const line = Math.ceil(document.querySelector('#main').getBoundingClientRect().top); let most = 0;
          for (let x = 0; x < innerWidth; x++) most = Math.max(most, ...px(x, line));
          return most;
        });
        assert.ok(bright < 60, `${width} × ${height}, ${v}, ${y} px gescrollt: Helligkeit ${bright} an der Kante`);
      }
    }
    await d.close();
  }
  d = null;
});
