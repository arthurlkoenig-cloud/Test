'use strict';
/* Das neue Aussehen hat zwei Regeln: Was eine Fläche mit runden Ecken hat, ist ein Knopf, alles andere ist nur Text.
   Und was leuchtet, ist gewählt, gemacht oder der eine Hauptknopf. */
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
  await check('Start');
  await d.act('pick', 'lower'); await check('Start, Lower gewählt');
  await d.act('pick', 'upper'); await d.act('start'); await d.wait(4000); await check('Training mit Vorschlag');
  await d.act('memo'); await check('Fenster Notiz'); await d.cancel();
  await d.act('weight'); await check('Fenster Gewicht'); await d.cancel();
  await d.act('deload-no'); await d.sets(1); await check('Pause');
  await d.act('fix', 0); await check('Fenster Satz korrigieren'); await d.cancel();
  await d.wait(151000); await check('Pause vorbei');
  await d.act('fail'); await d.wait(4000); await d.sets(1); await check('Startgewicht in der Pause');
  await d.jump('Schrägbank'); await check('Übung fertig in der Pause'); await d.ready(); await check('Übung fertig');
  await d.act('tab', 'home'); await check('Start mit laufendem Training');
  await d.act('resume'); await d.act('end'); await check('Fenster Beenden');
  await d.tap('#layer button:has-text("Alle Sätze geschafft")'); await check('Zusammenfassung');
  await d.tap('details.weiter summary'); await check('Zusammenfassung, Zeile offen');
  await d.act('summary-ok');
  await d.act('tab', 'stats'); await check('Übersicht');
  await d.tap('details.past summary'); await check('Übersicht, Training offen');
  await d.act('delete'); await check('Fenster Löschen'); await d.cancel();
  await d.act('tab', 'plan'); await check('Plan');
  await d.tap('details[data-ex="lat"] summary'); await check('Plan, Übung offen');
  await d.act('backup'); await check('Fenster Sichern'); await d.cancel();
  await d.act('restore'); await check('Fenster Einlesen'); await d.cancel();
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
    /* Ein Schalter mit mehreren Stellungen liegt als Ganzes auf einer Fläche. */
    const group = el.closest('nav.tabs > div, .seg'), f = (group || el).getBoundingClientRect(), x = (f.left + f.right) / 2, y = (f.top + f.bottom) / 2;
    const free = [[b.left + 14, b.top + 4], [b.right - 14, b.bottom - 4]].every(([p, q]) => { const hit = document.elementFromPoint(p, q); return hit && (el.contains(hit) || hit.contains(el)); });
    const main = el.closest('main'), edge = main && main.getBoundingClientRect();
    if (!free || edge && (b.top < edge.top + 22 && main.scrollTop > 0 || b.bottom > edge.bottom - 28 && main.scrollTop < main.scrollHeight - main.clientHeight - 1)) { missing = missing || el; continue; }
    el.looked = true; n++;
    /* An mindestens drei Seiten muss sich die Fläche oder ihr Rand vom Grund abheben. Unten geht eine offene Zeile weiter. */
    const sides = [[f.left, y, 1, 0], [f.right - 1, y, -1, 0], [x, f.top, 0, 1], [x, f.bottom - 1, 0, -1]].map(([p, q, dx, dy]) => {
      const out = px(p - 3 * dx, q - 3 * dy);
      return Math.max(...[1, 4].map(k => apart(out, px(p + k * dx, q + k * dy))));
    }).sort((p, q) => q - p);
    if (!el.disabled && sides[2] < (group ? 0.0175 : 0.034)) bad.push(`kaum zu sehen (${sides.map(v => v.toFixed(3)).join(' ')}): ${name}`);
    if (parseFloat(s.borderTopLeftRadius) < 10) bad.push('eckig: ' + name);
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
        /* Behälter, die selbst nur aus Knöpfen bestehen oder am Bildschirmrand kleben */
        if (el.matches('nav.tabs > div, .seg, details, .pult, .sheet')) continue;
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

test('ein Tipp auf den nächsten Satz hakt ihn ab, ein Doppeltipp zählt trotzdem nur einen', async () => {
  await open({storage: local(state())});
  await d.act('start');
  const count = async () => { const a = (await d.store()).S.active.v; return a.data.incline ? a.data.incline.sets.length : 0; };
  await d.page.locator('.set.now').dblclick(); await d.wait(700);
  assert.equal(await count(), 1);
  assert.equal(await d.page.locator('.sheet').count(), 0, 'das Korrigieren geht dabei nicht auf');
  await d.tap('.set.now');
  assert.equal(await count(), 2);
  assert.equal(await d.page.locator('button.set.ok').count(), 2);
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

test('die Leuchtröhre steigt mit der Pause, und am Ende geht der Hauptknopf an', async () => {
  await open({storage: local(state())});
  await d.act('start');
  /* level: wie hoch die Röhre im Pult steht, gemessen an der hellsten Zeile ganz links. lit: ob der Hauptknopf weiss leuchtet. */
  const see = () => measure(px => {
    const p = document.querySelector('.pult').getBoundingClientRect(), b = document.querySelector('.pult .primary').getBoundingClientRect();
    const rows = Array.from({length: Math.round(p.height)}, (_, k) => ({k, sum: px(4, p.top + k).reduce((a, c) => a + c)})), top = rows.reduce((a, c) => c.sum > a.sum ? c : a);
    return {level: 1 - top.k / p.height, lit: Math.min(...px(b.left + 40, (b.top + b.bottom) / 2)) > 200};
  });
  const check = async (level, lit, where) => { const s = await see(); assert.ok(Math.abs(s.level - level) < 0.03 && s.lit === lit, `${where}: ${JSON.stringify(s)}`); };
  await check(1, true, 'vor dem Satz');
  await d.page.locator('.primary').click(); await d.wait(700); await check(0, false, 'Pause beginnt');
  await d.wait(75000); await check(0.5, false, 'nach der Hälfte');
  await d.wait(75500); await check(1, true, 'Pause vorbei');
  assert.equal(await d.text('.vorbei'), 'Pause vorbei');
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

test('auf dem iPhone geht die Farbe bis an die Kanten, die Knöpfe bleiben frei von Notch und Home-Balken', async () => {
  await open({storage: local(state()), viewport: {width: 390, height: 760}});
  await d.page.evaluate(() => { const s = document.documentElement.style; s.setProperty('--oben', '47px'); s.setProperty('--unten', '34px'); });
  await d.act('start');
  const m = await d.page.evaluate(() => { const box = s => document.querySelector(s).getBoundingClientRect(); return {pult: box('.pult').bottom, unten: box('.pult .row').bottom, oben: box('.zurueck').top, titel: box('h1').top}; });
  assert.equal(Math.round(m.pult), 760);
  assert.ok(m.unten <= 760 - 34 && m.oben >= 47 && m.titel >= 47, JSON.stringify(m));
  const edges = () => measure(px => { const p = document.querySelector('.pult').getBoundingClientRect(); return [0, innerWidth - 1].map(x => Math.max(...px(x, p.top + 1))); });
  assert.ok((await edges()).every(v => v > 200), 'die Röhre geht von Kante zu Kante');
  await d.sets(19);
  const light = await d.page.evaluate(() => { const b = document.querySelector('.fazit').getBoundingClientRect(); return [b.left, b.right, document.querySelector('h1').getBoundingClientRect().top]; });
  assert.deepEqual(light.slice(0, 2), [0, 390]);
  assert.ok(light[2] >= 47);
});

test('quer gehalten sind im Training alle Knöpfe zu sehen', async () => {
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
    await d.close();
  }
  d = null;
});

test('Upper und Lower stehen ganz da, der Text hat überall Luft und liegt nie unter der Figur', async () => {
  for (const [width, height] of [[390, 712], [320, 568], [844, 390], [667, 375]]) {
    await open({storage: full(), viewport: {width, height}});
    const where = `${width} × ${height}`;
    const tiles = () => d.page.evaluate(() => [...document.querySelectorAll('.tag')].map(el => {
      const b = el.getBoundingClientRect(), text = [...el.querySelectorAll('b, span')].map(x => x.getBoundingClientRect()), body = [...el.querySelectorAll('path')].map(x => x.getBoundingClientRect());
      return {frei: text.every(p => body.every(q => p.right + 2 < q.left || p.left > q.right || p.bottom < q.top || p.top > q.bottom)), ganz: b.top >= 0 && b.bottom <= document.querySelector('.dock').getBoundingClientRect().top, oben: Math.min(...text.map(x => x.top)) - b.top, unten: b.bottom - Math.max(...text.map(x => x.bottom))};
    }));
    const check = (list, count) => {
      assert.equal(list.length, count, where);
      for (const x of list) assert.ok(x.ganz && x.frei && x.oben >= 5 && x.unten >= 5, `${where}: ${JSON.stringify(x)}`);
    };
    check(await tiles(), 2);
    await d.act('start'); await d.act('done'); await d.act('tab', 'home');
    check(await tiles(), 1);
    await d.close();
  }
  d = null;
});

test('der Schein der Leuchtröhren läuft weich aus und ist nirgends abgeschnitten', async () => {
  for (const [width, height] of [[390, 712], [320, 568]]) {
    /* Ein Training diese Woche, damit oben eine Röhre brennt */
    await open({storage: local(state(), months(session(MONDAY - 6 * 3600000, 'upper', {incline: [[6, 50]]}))), viewport: {width, height}});
    /* Grösster Sprung zwischen zwei Zeilen übereinander, von der Röhre nach oben */
    const steps = arg => measure((px, {sel, x, rows}) => {
      const b = document.querySelector(sel).getBoundingClientRect(), col = x == null ? (b.left + b.right) / 2 : x, top = sel === '.pult' ? b.top - rows : document.querySelector('h1').getBoundingClientRect().bottom;
      const line = []; for (let y = Math.floor(b.top) - 1; y > top; y--) line.push(Math.max(...px(col, y)));
      return {first: line[0], last: line[line.length - 1], jump: Math.max(...line.slice(1).map((v, k) => Math.abs(v - line[k])))};
    }, arg);
    const week = await steps({sel: '.woche .done'});
    assert.ok(week.first > 25 && week.last < 12 && week.jump <= 9, `${width} × ${height}, Woche: ${JSON.stringify(week)}`);
    await d.act('start');
    const desk = await steps({sel: '.pult', x: 5, rows: 60});
    assert.ok(desk.first > 90 && desk.last < 12 && desk.jump <= 24, `${width} × ${height}, Pult: ${JSON.stringify(desk)}`);
    await d.close();
  }
  d = null;
});

test('gescrollter Inhalt verschwindet weich, bevor er den Titel berührt', async () => {
  await open({storage: full()});
  for (const v of ['home', 'stats', 'plan']) {
    await d.act('tab', v);
    for (let y = 8; y <= 104; y += 8) {
      await d.page.evaluate(top => { document.querySelector('#main').scrollTop = top; }, y);
      const bright = await measure(px => {
        const h = document.querySelector('h1').getBoundingClientRect(); let most = 0;
        for (let q = h.bottom + 1; q < h.bottom + 5; q++) for (let x = 0; x < innerWidth; x++) most = Math.max(most, ...px(x, q));
        return most;
      });
      assert.ok(bright < 90, `${v}, ${y} px gescrollt: Helligkeit ${bright} direkt unter dem Titel`);
    }
  }
});
