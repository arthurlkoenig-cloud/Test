'use strict';
/* Das Aussehen hat vier Regeln.
   Jeder Satz ist ein Strich, überall gleich: farbig heisst gemacht, rot nicht geschafft, grau noch offen.
   Antippen kann man, was auf einer hellgrauen Taste liegt. Was nur zum Ablesen da ist, bleibt dunkler.
   Alles steht in einer Flucht, und es kommen nur wenige Schriftgrössen vor.
   Es bleibt ruhig und aufgeräumt: kein Schein, kein Flackern, und zu sehen ist nur, was man gerade braucht. */
const {test, after, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const {Device, shutdown, state, local, session, months, PLAN, MONDAY} = require('./harness');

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

/* „mochte die striche bei den einzelnen übingen die die sets zeigten“ hiess es, als sie einmal fehlten. */
test('jede Übung zeigt ihre Sätze als Striche: auf der Startseite, im Plan und oben im Training', async () => {
  const S = state({ex: {lat: {sets: 10}, pec: {sets: 1}, abs: {sets: 5}}}), sets = type => PLAN[type].map(id => S.ex[id].sets);
  for (const width of [390, 320]) {
    await open({storage: local(S), viewport: {width, height: 712}});
    /* Zählt nur, was man auch sieht: mindestens drei Pixel breit und hoch, mit einer Lücke zum nächsten. */
    const count = row => d.page.locator(row).evaluateAll(all => all.map(el => {
      const boxes = [...el.querySelectorAll('.striche i')].map(i => i.getBoundingClientRect());
      return boxes.filter((b, k) => b.width >= 3 && b.height >= 3 && (!k || b.left - boxes[k - 1].right >= 2)).length;
    }));
    for (const type of ['lower', 'upper']) { await d.act('pick', type); assert.deepEqual(await count('.heute li'), sets(type), `${width}: Startseite, ${type}`); }
    await d.act('tab', 'plan'); assert.deepEqual(await count('.gruppe summary:has(.striche)'), [...sets('upper'), ...sets('lower')], `${width}: Plan`);
    await d.act('tab', 'home');
    for (const type of ['lower', 'upper']) { await d.act('pick', type); await d.act('start'); assert.deepEqual(await count('.chip'), sets(type), `${width}: Training, ${type}`); await d.discard(); }
    await d.close();
  }
  d = null;
});

test('jeder gemachte Satz färbt seinen Strich: blau bei Upper, orange bei Lower und rot, wenn er nicht geschafft ist', async () => {
  const color = sel => measure((px, sel) => [...document.querySelectorAll(sel)].map(el => {
    const b = el.getBoundingClientRect(), [red, green, blue] = px((b.left + b.right) / 2, (b.top + b.bottom) / 2);
    return Math.max(red, green, blue) - Math.min(red, green, blue) < 24 ? 'grau' : blue > red ? 'blau' : green > 130 ? 'orange' : 'rot';
  }).join(' '), sel);
  for (const [type, on] of [['upper', 'blau'], ['lower', 'orange']]) {
    await open({storage: local(state())});
    await d.act('pick', type); await d.act('start');
    const both = async want => { for (const sel of ['.chip[aria-current] i', '.saetze i']) assert.equal(await color(sel), want, `${type}, ${sel}`); };
    await both('grau grau grau');
    await d.sets(1); await both(`${on} grau grau`);
    await d.wait(181000); await d.act('fail'); await both(`${on} rot grau`);
    /* Die Striche bleiben stehen, wenn die Übung wartet: oben im Training und auf der Startseite. */
    await d.later();
    assert.equal(await color('.chip:first-child i'), `${on} rot grau`, `${type}: Übung wartet`);
    await d.act('tab', 'home'); assert.equal(await color('.heute li:first-child i'), `${on} rot grau`, `${type}: Startseite`);
    await d.act('resume'); await d.act('jump', 0); await d.act('undo'); await both(`${on} grau grau`);
    await d.close();
  }
  d = null;
});

test('oben im Training steht jeder Name genau über seinen Strichen, immer mit demselben Abstand und nie kleiner als 13 Pixel', async () => {
  for (const [width, height] of [[430, 860], [390, 712], [375, 667], [360, 640], [320, 568]]) {
    await open({storage: local(state()), viewport: {width, height}});
    for (const type of ['upper', 'lower']) {
      await d.act('pick', type); await d.act('start');
      const check = async where => {
        const list = await d.page.evaluate(() => [...document.querySelectorAll('.chip')].map(el => {
          const range = document.createRange(), name = el.querySelector('span'); range.selectNodeContents(name);
          const n = range.getBoundingClientRect(), s = el.querySelector('.striche').getBoundingClientRect();
          return {name: name.innerText, gap: Math.round(s.top - n.bottom), left: Math.round(n.left - s.left), over: Math.round(n.right - s.right), size: parseFloat(getComputedStyle(name).fontSize)};
        }));
        assert.deepEqual(list.filter(x => x.gap < 5 || x.gap !== list[0].gap || Math.abs(x.left) > 1 || x.over > 1 || x.size < 13), [], `${width}, ${type}, ${where}`);
      };
      await check('am Anfang'); await d.sets(3); await check('eine Übung fertig');
      await d.act('jump', 0); await check('die fertige Übung ist die aktuelle');
      await d.discard();
    }
    await d.close();
  }
  d = null;
});

test('unter den Strichen der aktuellen Übung steht, was gemacht ist und welcher Satz kommt', async () => {
  await open({storage: local(state({ex: {incline: {sets: 4}, lat: {sets: 7}}}))});
  await d.act('start');
  const under = async () => (await d.page.locator('.saetze li').allInnerTexts()).map(x => x.trim());
  assert.deepEqual(await under(), ['Satz 1', 'Satz 2', 'Satz 3', 'Satz 4']);
  await d.sets(1); await d.act('rest-skip'); await d.act('reps', -1); await d.act('fail'); await d.act('rest-skip'); await d.act('fail');
  assert.deepEqual(await under(), ['6 Wdh.', '5 Wdh.', 'nicht geschafft', 'Satz 4']);
  assert.equal(await d.page.locator('.saetze .jetzt').innerText(), 'Satz 4', 'hell ist der Satz, der kommt');
  /* Bei vielen Sätzen ist unter dem Strich nur noch Platz für die Zahl. */
  await d.jump('Latzug'); await d.act('rest-skip'); await d.sets(2);
  assert.deepEqual(await under(), ['8', '8', '', '', '', '', '']);
  /* Welcher Satz als Nächster kommt, sagt darum auch der Strich selbst: Er ist heller als die danach. */
  const light = await measure(px => [...document.querySelectorAll('.saetze i')].map(el => { const b = el.getBoundingClientRect(); return Math.max(...px((b.left + b.right) / 2, (b.top + b.bottom) / 2)); }));
  assert.ok(light[2] > light[3] + 20 && new Set(light.slice(3)).size === 1, String(light));
});

test('eine Übung mit nur einem Satz steht auch sprachlich richtig da', async () => {
  await open({storage: local(state({ex: {incline: {sets: 1}}}))});
  await d.act('start'); await d.sets(1); await d.jump('Schrägbank');
  assert.match(await d.text('.zeit'), /Satz gemacht/); assert.doesNotMatch(await d.text('.zeit'), /Alle 1/);
  await d.act('rest-skip'); assert.doesNotMatch(await d.text('.zahl.fertig'), /Alle 1/);
});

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
    const free = [[b.left + 14, b.top + 4], [b.right - 14, b.bottom - 4]].every(([p, q]) => { const hit = document.elementFromPoint(p, q); return hit && (el.contains(hit) || hit.contains(el)); });
    const main = el.closest('main'), edge = main && main.getBoundingClientRect();
    if (!free || edge && (b.top < edge.top + 22 && main.scrollTop > 0 || b.bottom > edge.bottom - 28 && main.scrollTop < main.scrollHeight - main.clientHeight - 1)) { missing = missing || el; continue; }
    el.looked = true; n++;
    /* Der Finger trifft auch noch ein paar Pixel daneben, wenn der Knopf dort unsichtbar weiterreicht. */
    const more = Math.max(0, -2 * parseFloat(getComputedStyle(el, '::after').top) || 0);
    if (b.height + more < 44 || b.width + more < 44) bad.push(`zu klein (${Math.round(b.width)} × ${Math.round(b.height)}): ${name}`);
    /* Zwei feste Leisten kommen ohne Tasten aus: die Bereiche unten (jeder mit Zeichen) und die Übungen oben (jede mit Strichen). Beide zeigen, wo man ist. */
    if (el.matches('nav.tabs button')) { if (!el.querySelector('svg') || !el.innerText.trim()) bad.push('Bereich ohne Zeichen oder Namen: ' + name); continue; }
    if (el.matches('.chip')) { if (!el.querySelector('.striche i') || !el.innerText.trim()) bad.push('Übung ohne Striche oder Namen: ' + name); continue; }
    /* Was keine eigene Farbe hat, liegt mit anderem zusammen auf einer Fläche. Fenster und Listen sind so breit wie ihre Zeilen: Dort zählt links und rechts. */
    const plain = s.backgroundImage === 'none' && /, 0\)$/.test(s.backgroundColor);
    const group = el.matches('.feld') ? el.querySelector('.reihe') : plain ? el.closest('.reihe, .seg, .gruppe') : el.matches('.sheet > .taste') ? el : null;
    if (plain && !group) { bad.push('liegt auf keiner Fläche: ' + name); continue; }
    const row = (group || el).getBoundingClientRect(), f = group && group.matches('.reihe') ? group.closest('.anzeige').getBoundingClientRect() : row;
    const x = (f.left + f.right) / 2, y = group ? (Math.max(b.top, row.top) + Math.min(b.bottom, row.bottom)) / 2 : (f.top + f.bottom) / 2;
    /* Zwischen zwei Tasten derselben Reihe liegt eine dunkle Linie, sonst sähen sie aus wie eine. */
    if (el.matches('.reihe > button + button, .feld + .feld .reihe > button') && Math.max(...px(b.left - 1, y)) > 12 && Math.max(...px(b.left, y)) > 12) bad.push('keine Trennlinie: ' + name);
    /* Eine eigene Fläche muss sich an mindestens drei Seiten vom Grund abheben, eine gemeinsame links und rechts von ihren Zeilen. */
    const sides = [[f.left, y, 1, 0], [f.right - 1, y, -1, 0], ...(group ? [] : [[x, f.top, 0, 1], [x, f.bottom - 1, 0, -1]])].map(([p, q, dx, dy]) => {
      const out = px(p - 3 * dx, q - 3 * dy);
      return Math.max(...[1, 4].map(k => apart(out, px(p + k * dx, q + k * dy))));
    }).sort((p, q) => q - p);
    if (!el.disabled && sides[group ? 1 : 2] < (group ? 0.0175 : 0.034)) bad.push(`kaum zu sehen (${sides.map(v => v.toFixed(3)).join(' ')}): ${name}`);
    if (el.matches('summary') && getComputedStyle(el, '::after').borderBottomWidth === '0px') bad.push('Zeile ohne Pfeil: ' + name);
  }
  if (missing) missing.scrollIntoView({block: 'center'});
  return {bad, n, missing: missing && (missing.innerText || missing.tagName).trim().slice(0, 40)};
}

test('alles, was man antippen kann, liegt sichtbar auf einer Taste und ist gross genug für den Finger', async () => {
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

test('nichts anderes sieht aus wie ein Knopf: was nur zum Ablesen da ist, bleibt dunkler als jede Taste', async () => {
  await open({storage: full()});
  await everywhere(async where => {
    const bad = await d.page.evaluate(() => {
      const out = [], root = document.querySelector('#layer .sheet') || document.querySelector('#app');
      const light = v => { const c = (v.match(/[\d.]+/g) || [0]).map(Number); return c.length === 4 && c[3] < 0.05 ? 0 : Math.max(...c.slice(0, 3)); };
      const key = Math.max(...getComputedStyle(root).getPropertyValue('--taste').match(/\w\w/g).map(x => parseInt(x, 16)));
      for (const el of root.querySelectorAll('*')) {
        if (!el.checkVisibility() || el.closest('svg, button, a, summary, select, label.file, input, textarea')) continue;
        const s = getComputedStyle(el), b = el.getBoundingClientRect();
        if (b.width < 36 || b.height < 24 || el.matches('.reihe') && el.children.length === el.querySelectorAll('button').length) continue;
        if (light(s.backgroundColor) > key - 8 || s.backgroundImage !== 'none') out.push(el.tagName + '.' + el.className + ' ' + el.innerText.slice(0, 30));
      }
      return out;
    });
    assert.deepEqual(bad, [], where);
  });
});

/* „wirkt zu unprofesionel“ hiess es über den Entwurf davor. Was dort jeder Kasten für sich entschied, ist jetzt eine Regel. */
test('alles steht in einer Flucht: Titel, Striche, Anzeige und Knöpfe beginnen und enden an derselben Kante', async () => {
  for (const [width, height] of [[390, 712], [360, 640], [320, 568]]) {
    await open({storage: full(), viewport: {width, height}});
    await everywhere(async where => {
      const {left, right, off} = await d.page.evaluate(() => {
        document.getAnimations().forEach(x => x.finish());
        const sheet = document.querySelector('#layer .sheet'), out = [], lefts = [], rights = [];
        const box = el => { const s = getComputedStyle(el), b = el.getBoundingClientRect(); return [b.left + parseFloat(s.paddingLeft), b.right - parseFloat(s.paddingRight)]; };
        /* Die Kanten gibt der Rahmen vor. Was auf keiner Fläche liegt, beginnt genau dort, eine Fläche ebenso. */
        for (const part of sheet ? [sheet] : document.querySelectorAll('.top, main, .dock')) {
          const [l, r] = box(part); lefts.push(Math.round(l)); rights.push(Math.round(r));
          for (const el of part.children) { if (!el.checkVisibility() || el.matches('.vh')) continue; const b = el.getBoundingClientRect(); if (b.left < l - 0.6 || b.right > r + 0.6) out.push(`${el.className || el.tagName}: ${b.left} bis ${b.right}`); }
        }
        /* Die Namen oben sind Tasten: Ihre Fläche ragt hinaus, damit der Text in der Flucht steht. */
        const chip = document.querySelector('.chip'); if (chip && !sheet) { lefts.push(Math.round(chip.querySelector('span').getBoundingClientRect().left)); rights.push(Math.round(document.querySelectorAll('.chip')[3].querySelector('.striche').getBoundingClientRect().right)); }
        for (const el of (sheet || document).querySelectorAll('.primary, .fuss, .anzeige, .saetze, .kopf, .heute, .tage, .woche, .gruppe, .stats, .wahlfeld')) { if (!el.checkVisibility() || el.closest('.anzeige .fuss')) continue; const b = el.getBoundingClientRect(); lefts.push(Math.round(b.left)); rights.push(Math.round(b.right)); }
        return {left: [...new Set(lefts)], right: [...new Set(rights)], off: out};
      });
      assert.deepEqual([left.length, right.length, off], [1, 1, []], `${width} × ${height}, ${where}: links ${left}, rechts ${right}`);
    });
    await d.close();
  }
  d = null;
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
          if (!w.currentNode.data.trim() || !el.checkVisibility() || el.closest('.vh, svg, option') || getComputedStyle(el).clipPath === 'inset(50%)') continue;
          if (parseFloat(getComputedStyle(el).fontSize) < 13) out.push('kleiner als 13 Pixel: ' + w.currentNode.data.trim());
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
  assert.match(await d.text('.zeit'), /Danach 50 kg × 6/);
  await d.weight(55);
  assert.match(await d.text('.zeit'), /Danach 55 kg × 6/);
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

test('in der Pause ist der Hauptknopf aus, lädt sich mit der Zeit auf und ist am Ende wieder ganz hell', async () => {
  await open({storage: local(state())});
  await d.act('start');
  /* level: wie weit das Helle den Knopf füllt, gemessen in einer Zeile unter der Schrift. words: ob die Schrift links und rechts der Grenze zu lesen ist. */
  const see = () => measure(px => {
    const b = document.querySelector('.pult .primary').getBoundingClientRect(), y = b.bottom - 9, from = Math.ceil(b.left) + 20, to = Math.floor(b.right) - 20, bright = c => Math.min(...c) > 200;
    let edge = from; while (edge < to && bright(px(edge, y))) edge++;
    const range = document.createRange(); range.selectNodeContents(document.querySelector('.pult .primary').firstChild);
    const w = range.getBoundingClientRect(), mid = (w.top + w.bottom) / 2;
    const ink = (l, r) => { let dark = 0, light = 0; for (let x = Math.ceil(l); x < r; x++) for (let q = mid - 5; q < mid + 5; q++) { const c = px(x, q); if (Math.max(...c) < 70) dark++; if (bright(c)) light++; } return [dark, light]; };
    const cut = Math.min(w.right, Math.max(w.left, edge)), [onBright] = ink(w.left, cut - 2), [, onDark] = ink(cut + 2, w.right);
    return {level: edge === from ? 0 : edge === to ? 1 : (edge - b.left) / b.width, words: (cut - w.left < 12 || onBright > 10) && (w.right - cut < 12 || onDark > 10)};
  });
  const check = async (level, where) => { const s = await see(); assert.ok(Math.abs(s.level - level) < 0.06 && s.words, `${where}: ${JSON.stringify(s)}`); };
  await check(1, 'vor dem Satz');
  await d.page.locator('.primary').click(); await d.wait(700); await check(0, 'Pause beginnt');
  await d.wait(75000); await check(0.5, 'nach der Hälfte');
  await d.wait(45000); await check(0.8, 'kurz vor dem Ende');
  await d.wait(30500); await check(1, 'Pause vorbei');
  assert.equal(await d.page.locator('.saetze .jetzt').innerText(), 'Satz 2');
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

test('Upper und Lower sind auf jeder Bildschirmgrösse zwei gleich grosse Tasten mit ganzem Namen, und man sieht, welche gewählt ist', async () => {
  const sizes = [[320, 480], [320, 568], [360, 640], [360, 740], [375, 667], [390, 664], [390, 712], [390, 760], [412, 820], [430, 860], [768, 1000], [667, 375], [844, 390]];
  await open({storage: full()});
  await d.page.evaluate(() => document.fonts.ready);
  for (const [width, height] of sizes) {
    await d.page.setViewportSize({width, height});
    for (const type of ['lower', 'upper']) {
      await d.page.evaluate(t => document.querySelector(`.tag[data-v="${t}"]`).click(), type);
      const list = await measure(px => [...document.querySelectorAll('.tag')].map(el => {
        const b = el.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(el);
        const words = [...range.getClientRects()].filter(q => q.width > 1), c = px(b.left + b.width * 0.7, b.top + 1);
        return {size: `${Math.round(b.width)} × ${Math.round(b.height)}`, whole: b.top >= 0 && b.bottom <= document.querySelector('.dock').getBoundingClientRect().top, air: Math.round(Math.min(...words.flatMap(q => [q.left - b.left, b.right - q.right, q.top - b.top, b.bottom - q.bottom]))), ring: Math.max(...c) - Math.min(...c) > 90};
      }));
      const [a, b] = list, on = type === 'upper' ? a : b, off = type === 'upper' ? b : a;
      assert.ok(list.length === 2 && a.size === b.size && list.every(x => x.whole && x.air >= 6) && on.ring && !off.ring, `${width} × ${height}, ${type}: ${JSON.stringify(list)}`);
    }
  }
});

test('die Startseite zeigt auf üblichen Handys alle Übungen des Tages, ohne dass man scrollen muss', async () => {
  await open({storage: local(state())});
  for (const [width, height] of [[360, 640], [375, 667], [390, 664], [390, 712], [412, 780], [430, 860]]) {
    await d.page.setViewportSize({width, height});
    for (const type of ['lower', 'upper']) {
      await d.act('pick', type);
      const m = await d.page.evaluate(() => {
        const rows = [...document.querySelectorAll('.heute li')].map(el => el.getBoundingClientRect()), main = document.querySelector('#main');
        const fade = parseFloat(getComputedStyle(document.querySelector('.dock'), '::before').height);
        return {rows: rows.length, low: Math.round(Math.min(...rows.map(b => b.height))), frei: Math.round(document.querySelector('.dock').getBoundingClientRect().top - fade - rows.at(-1).bottom), scroll: main.scrollHeight - main.clientHeight};
      });
      assert.ok(m.rows === PLAN[type].length && m.frei >= 0 && m.scroll <= 0 && m.low >= 38, `${width} × ${height}, ${type}: ${JSON.stringify(m)}`);
    }
  }
});

/* „Ein wenig zu cluttered“ hiess es über einen früheren Entwurf. Dort lagen im Training 47 Kästchen, Striche und Zeichen auf dem Bildschirm.
   Die Striche einer Übung zählen hier als eines, und eine Liste mit festen Spalten liest man als eines. */
test('es bleibt aufgeräumt: auf jedem Bildschirm liegt nur wenig, in wenigen Schriftgrössen', async () => {
  await open({storage: full(), viewport: {width: 390, height: 712}});
  const things = () => d.page.evaluate(() => {
    const seen = el => { const b = el.getBoundingClientRect(); return b.width > 2 && b.height > 2 && b.bottom > 0 && b.top < innerHeight && el.checkVisibility({visibilityProperty: true}); };
    const face = el => { const s = getComputedStyle(el); return s.backgroundImage !== 'none' || !/, 0\)$/.test(s.backgroundColor); };
    const all = [...document.querySelectorAll('#app *')].filter(seen), words = all.filter(el => !el.closest('svg, .vh') && [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim()));
    return {flaechen: all.filter(el => !el.closest('svg, .striche, .saetze') && face(el)).length, zeichen: all.filter(el => el.matches('svg')).length,
      texte: words.filter(el => !el.closest('.heute')).length, groessen: new Set(words.map(el => Math.round(parseFloat(getComputedStyle(el).fontSize)))).size};
  });
  const seen = {Start: await things()};
  await d.act('start'); await d.act('deload-no'); seen.Training = await things();
  await d.act('done'); seen.Pause = await things();
  await d.wait(151000); seen['nach der Pause'] = await things();
  for (const v of ['stats', 'plan']) { await d.act('tab', 'home'); await d.act('tab', v); seen[v] = await things(); }
  for (const [where, x] of Object.entries(seen)) assert.ok(x.flaechen <= 10 && x.zeichen <= 5 && x.groessen <= 9 && (where === 'plan' || where === 'stats' || x.texte <= 27), `${where}: ${JSON.stringify(seen)}`);
});

/* „Ein wenig zu flashy“ hiess es über den leuchtenden Entwurf. Damit es ruhig bleibt, steht das hier als Regel. */
test('nichts ist grell: Farbe haben nur Striche, der gewählte Tag und Hinweise, und nirgends leuchtet etwas', async () => {
  await open({storage: full()});
  await everywhere(async where => {
    /* Anteil der Bildpunkte in kräftiger Farbe (OKLab, Buntheit über 0,1). Im leuchtenden Entwurf waren es im Training über 20 %. */
    const loud = await measure(px => {
      let n = 0, all = 0;
      for (let y = 0; y < innerHeight; y += 2) for (let x = 0; x < innerWidth; x += 2) {
        const [r, g, b] = px(x, y).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0514 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt);
        all++; if (0.2105 * l + 0.7936 * m > 0.35 && Math.hypot(1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s) > 0.1) n++;
      }
      return 100 * n / all;
    });
    assert.ok(loud < 1.5, `${where}: ${loud.toFixed(1)} % des Bildes sind farbig`);
    const glow = await d.page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('body *')) for (const part of [null, '::before', '::after']) {
        const s = getComputedStyle(el, part);
        if (part && s.content === 'none') continue;
        const outer = s.boxShadow.split(/,(?![^(]*\))/).some(x => x !== 'none' && !x.includes('inset'));
        /* Ein Verlauf ist nur erlaubt, wo Gescrolltes unter einer Leiste ins Schwarze verschwindet. */
        const fade = s.backgroundImage !== 'none' && !(part && el.matches('.top, .dock, nav.tabs') && /^linear-gradient\(rgba?\(0, 0, 0/.test(s.backgroundImage));
        if (outer || fade || s.filter !== 'none' || s.textShadow !== 'none') out.push(`${el.tagName}.${el.className.baseVal || el.className}${part || ''}`);
      }
      return out;
    });
    assert.deepEqual(glow, [], where);
  });
});

/* Misst jeden Text gegen das, was wirklich dahinter liegt: ein Bild ohne Text, dazu die Farbe der Schrift. Verlangt ist, was für Lesbarkeit üblich ist: 4,5 zu 1, bei grosser Schrift 3 zu 1. */
test('jeder Text hebt sich gut vom Grund ab', async () => {
  await open({storage: full(), viewport: {width: 390, height: 1700}});
  let count = 0;
  await everywhere(async where => {
    await d.page.evaluate(() => { const s = document.createElement('style'); s.id = 'blank'; s.textContent = '*,*::placeholder,*::after{-webkit-text-fill-color:transparent!important}svg text{fill:transparent!important}'; document.head.append(s); });
    const list = await measure(px => {
      document.querySelector('#blank').remove();
      const light = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const out = [], root = document.querySelector('#layer .sheet') || document.querySelector('#app'), walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const n = walk.currentNode, el = n.parentElement;
        if (!n.data.trim() || !el.checkVisibility() || el.closest('.vh, option, textarea, [disabled]')) continue;
        const s = getComputedStyle(el), ink = (el.closest('svg') ? s.fill : s.color).match(/[\d.]+/g).map(Number), size = parseFloat(s.fontSize), big = size >= 24 || size >= 18.66 && Number(s.fontWeight) >= 600, range = document.createRange();
        range.selectNodeContents(n);
        for (const b of range.getClientRects()) {
          const x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, top = document.elementFromPoint(x, y);
          if (b.width < 2 || !top || !(el.contains(top) || top.contains(el))) continue;
          const [hi, lo] = [light(ink.slice(0, 3)), light(px(x, y))].sort((p, q) => q - p);
          out.push({text: n.data.trim().slice(0, 30), size, ok: (hi + 0.05) / (lo + 0.05) >= (big ? 3 : 4.5), ratio: ((hi + 0.05) / (lo + 0.05)).toFixed(1)});
        }
      }
      return out;
    });
    count += list.length;
    /* Unter dem hellen Teil des ladenden Knopfs liegt derselbe Text noch einmal schwarz. */
    assert.deepEqual(list.filter(x => !(x.ok || where.includes('Pause') && /^(Satz gemacht|Weiter: |Gewicht speichern)/.test(x.text))).map(x => `${x.text}: ${x.ratio}, ${x.size}px`), [], where);
  });
  assert.ok(count > 500, `${count} Texte gemessen`);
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
