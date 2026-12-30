'use strict';
/* Das neue Aussehen hat eine Regel: Was eine Fläche mit runden Ecken hat, ist ein Knopf. Alles andere ist nur Text. */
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

/* Ein Stand, in dem jede Art von Knopf vorkommt: Notiz, leichterer Vorschlag, fehlendes Startgewicht, vergangene Trainings. */
const full = () => local(
  state({ex: {incline: {w: 102.5, reps: 10, fails: 3, deload: 92.5}, lat: {w: null}}, memo: {incline: {v: 'Sitz 4', u: 1}}}),
  months(session(MONDAY - 86400000, 'upper', {incline: [[10, 102.5], [9, 102.5], [8, 102.5]]}), session(MONDAY - 2 * 86400000, 'lower', {abs: [[12, 40]]})));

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

test('alles, was man antippen kann, hat eine eigene sichtbare Fläche und ist gross genug für den Finger', async () => {
  await open({storage: full()});
  let count = 0;
  await everywhere(async where => {
    const {bad, n} = await d.page.evaluate(() => {
      document.getAnimations().forEach(x => x.finish());
      const rgb = c => (c.match(/[\d.]+/g) || []).map(Number), solid = c => c.length === 3 || c[3] > 0.9;
      const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const own = el => { const c = rgb(getComputedStyle(el).backgroundColor); return c.length && solid(c) ? c.slice(0, 3) : null; };
      const pult = document.querySelector('.pult');
      /* Farbe, die hinter dem Knopf liegt. Auf dem Pult ist das je nach Pause die dunkle oder die kräftige. */
      const behind = el => {
        for (let p = el.parentElement; p; p = p.parentElement) {
          if (p === pult) return ['--tief', '--farbe'].map(v => { const s = document.createElement('i'); s.style.color = getComputedStyle(p).getPropertyValue(v); document.body.append(s); const c = rgb(getComputedStyle(s).color); s.remove(); return c; });
          if (p.matches('nav.tabs > div, .seg')) continue;
          const c = own(p); if (c) return [c];
        }
        return [[0, 0, 0]];
      };
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const bad = []; let n = 0;
      const layer = document.querySelector('#layer .sheet'), root = layer || document.querySelector('#app');
      for (const el of root.querySelectorAll('button, a, summary, select, label.file, [data-a]')) {
        if (!el.checkVisibility()) continue;
        const b = el.getBoundingClientRect(), s = getComputedStyle(el), name = (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40);
        n++;
        /* Ein Schalter mit mehreren Stellungen liegt als Ganzes auf einer Fläche. Bei einer aufklappbaren Zeile trägt der Rahmen die Farbe. */
        const group = el.closest('nav.tabs > div, .seg'), face = own(el) || (group && own(group)) || (el.matches('summary') && own(el.parentElement));
        if (!face) { bad.push('keine Fläche: ' + name); continue; }
        /* Ein kräftiger Rahmen zählt wie eine Fläche. */
        const rim = s.boxShadow.includes('inset') && rgb(s.boxShadow.split('inset')[0]).slice(0, 3);
        const least = Math.min(...behind(el.matches('summary') ? el.parentElement : el).map(c => Math.max(ratio(face, c), rim ? ratio(rim, c) : 0)));
        if (least < (group ? 1.15 : 1.3)) bad.push(`kaum zu sehen (${least.toFixed(2)}): ${name}`);
        if (parseFloat(s.borderTopLeftRadius) < 10) bad.push('eckig: ' + name);
        /* Der Finger trifft auch noch ein paar Pixel daneben, wenn der Knopf dort unsichtbar weiterreicht. */
        const more = Math.max(0, -2 * parseFloat(getComputedStyle(el, '::after').top) || 0);
        if (b.height + more < 44 || b.width + more < 44) bad.push(`zu klein (${Math.round(b.width)} × ${Math.round(b.height)}): ${name}`);
      }
      return {bad, n};
    });
    assert.deepEqual(bad, [], where);
    count += n;
  });
  assert.ok(count > 200, `${count} Knöpfe geprüft`);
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

test('die Farbe steigt mit der Pause und ist am Ende ganz oben', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.page.locator('.primary').click(); await d.wait(300);
  const level = () => d.page.evaluate(() => Number(getComputedStyle(document.querySelector('.pult')).getPropertyValue('--p') || 1));
  assert.ok(await level() < 0.02);
  await d.wait(75000);
  assert.ok(Math.abs(await level() - 0.5) < 0.02, `nach der Hälfte bei ${await level()}`);
  await d.wait(75500);
  assert.equal(await level(), 1);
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
  await d.sets(19);
  const band = await d.page.evaluate(() => { const b = document.querySelector('.top').getBoundingClientRect(); return [b.top, getComputedStyle(document.querySelector('.top')).backgroundColor, getComputedStyle(document.querySelector('.band')).backgroundColor]; });
  assert.equal(band[0], 0);
  assert.equal(band[1], band[2]);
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

test('Upper und Lower stehen ganz da, der Text hat überall Luft', async () => {
  for (const [width, height] of [[390, 712], [320, 568], [844, 390], [667, 375]]) {
    await open({storage: full(), viewport: {width, height}});
    const where = `${width} × ${height}`;
    const tiles = () => d.page.evaluate(() => [...document.querySelectorAll('.tag')].map(el => {
      const b = el.getBoundingClientRect(), text = [...el.querySelectorAll('b, span')].map(x => x.getBoundingClientRect());
      return {ganz: b.top >= 0 && b.bottom <= document.querySelector('.dock').getBoundingClientRect().top, oben: Math.min(...text.map(x => x.top)) - b.top, unten: b.bottom - Math.max(...text.map(x => x.bottom))};
    }));
    const check = (list, count) => {
      assert.equal(list.length, count, where);
      for (const x of list) assert.ok(x.ganz && x.oben >= 5 && x.unten >= 5, `${where}: ${JSON.stringify(x)}`);
    };
    check(await tiles(), 2);
    await d.act('start'); await d.act('done'); await d.act('tab', 'home');
    check(await tiles(), 1);
    await d.close();
  }
  d = null;
});
