'use strict';
const {test, after, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const {until, Cloud, Device, shutdown, state, local, session, months, MONDAY} = require('./harness');

let d = null;
const open = async o => (d = await Device.create(o));
afterEach(async () => {
  if (!d) return;
  assert.deepEqual(d.errors, [], 'keine Skriptfehler');
  await d.close(); d = null;
});
after(shutdown);

/* Erste Übung mit Gewicht, zweite noch ohne: so sieht das allererste Training aus. */
const firstTime = () => state({ex: {lat: {w: null}}});

/* ---------- Eingaben gehen nicht verloren ---------- */
test('ein eingegebenes Startgewicht bleibt stehen, wenn der Pausentimer verschwindet', async () => {
  await open({storage: local(firstTime())});
  await d.act('start'); await d.sets(3);
  await d.page.locator('#startW').fill('40');
  await d.wait(150000 + 95000);
  assert.equal(await d.page.locator('#rest').count(), 0);
  assert.equal(await d.page.locator('#startW').inputValue(), '40');
});

test('ein eingegebenes Startgewicht bleibt stehen, wenn Daten aus der Cloud kommen', async () => {
  const cloud = new Cloud({state: firstTime()});
  await open({cloud});
  await d.act('start'); await d.sets(3);
  for (let i = 0; i < 4; i++) await d.tap('.stepper button:last-child');
  assert.equal(await d.page.locator('#startW').inputValue(), '10');
  cloud.docs.state = {...cloud.docs.state, sound: {v: false, u: MONDAY + 9e6}};
  await cloud.deliver(d.page);
  assert.equal(await d.page.locator('#startW').inputValue(), '10');
});

test('ein eingegebenes Startgewicht bleibt nach einem App-Wechsel stehen', async () => {
  await open({storage: local(firstTime())});
  await d.act('start'); await d.sets(3);
  for (let i = 0; i < 4; i++) await d.tap('.stepper button:last-child');
  await d.background(); await d.foreground();
  assert.equal(await d.page.locator('#startW').inputValue(), '10');
  await d.act('start-weight');
  assert.equal((await d.ex('lat')).w, 10);
});

test('eine Zahl im Plan wird übernommen, auch wenn das Feld beim Wechseln noch aktiv ist', async () => {
  await open({storage: local(state())});
  await d.act('tab', 'plan');
  await d.tap('details[data-ex="lat"] summary');
  await d.page.locator('#f-lat-w').click();
  await d.page.keyboard.press('Control+A');
  await d.page.keyboard.type('42,5');
  /* iPhone: Tippen auf einen Knopf nimmt dem Feld den Fokus nicht weg. */
  await d.page.evaluate(() => { window.__silentRemoval(); document.querySelector('[data-a="tab"][data-v="home"]').click(); });
  await d.wait(100);
  assert.equal((await d.ex('lat')).w, 42.5);
});

test('eine Zahl im Plan wird übernommen, auch wenn man die Übung direkt zuklappt', async () => {
  await open({storage: local(state())});
  await d.act('tab', 'plan');
  await d.tap('details[data-ex="lat"] summary');
  await d.page.locator('#f-lat-w').click();
  await d.page.keyboard.press('Control+A');
  await d.page.keyboard.type('42,5');
  await d.page.evaluate(() => { window.__silentRemoval(); document.querySelector('details[data-ex="lat"] summary').click(); });
  assert.equal((await d.ex('lat')).w, 42.5);
});

test('bei einem Update ohne Gerätespeicher und ohne Netz bleiben die abgehakten Sätze erhalten', async () => {
  const cloud = new Cloud({state: state()});
  await open({cloud, brokenStorage: true, hot: 'spät'});
  await d.act('start');
  cloud.offline = true;
  await d.sets(2);
  await d.update();
  await d.act('tab', 'plan');                              // schneller Tipp, bevor die Plattform antwortet
  await d.page.evaluate(() => window.__answer());
  assert.match(await d.text('h1'), /Plan/);                // die Ansicht springt nicht mehr weg
  await d.act('tab', 'home'); await d.act('resume');
  assert.equal(await d.good(), 2);
});

test('ohne Gerätespeicher öffnet sich ein laufendes Training direkt aus der Cloud', async () => {
  const cloud = new Cloud({state: state()});
  await open({cloud, brokenStorage: true});
  await d.act('start'); await d.sets(1); await d.wait(500);
  await d.page.reload(); await d.wait(100);
  await until(() => d.page.locator('.exname').count());
  assert.equal(await d.text('.exname'), 'Schrägbrustpresse');
  assert.equal(await d.good(), 1);
});

test('nach einem Update der offenen Seite sind Ansicht und Eingabe noch da', async () => {
  await open({cloud: new Cloud({state: firstTime()}), hot: 'ja'});
  await d.act('start'); await d.sets(3);
  await d.page.locator('#startW').fill('40');
  await d.update(); await d.wait(100);
  assert.equal(await d.page.locator('#startW').inputValue(), '40');
});

test('die App startet auch, wenn die Update-Funktion der Plattform nie antwortet', async () => {
  await open({cloud: new Cloud({state: state()}), hot: 'stumm'});
  await d.wait(3000);
  assert.match(await d.text('.primary'), /Upper starten/i);
});

test('eine getippte Notiz geht nicht verloren, wenn man neben das Fenster tippt', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.memo();
  await d.page.locator('#memo').fill('Sitz 4');
  await d.page.mouse.click(195, 40); await d.wait(700);
  if (await d.page.locator('#layer .sheet').count()) { await d.page.mouse.click(195, 40); await d.wait(700); }
  assert.equal(await d.page.locator('#layer .sheet').count(), 0);
  assert.equal(await d.text('.memo'), 'Sitz 4');
});

test('eine ungültige Zahl lässt das Fenster offen, damit man sie verbessern kann', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.act('weight');
  await d.page.locator('#newW').fill('4,,5');
  await d.tap('#layer .primary');
  assert.equal(await d.page.locator('#newW').inputValue(), '4,,5');
  await d.page.locator('#newW').fill('45');
  await d.tap('#layer .primary');
  assert.equal((await d.ex('incline')).w, 45);
});

test('die Fertig-Taste der Tastatur speichert das Startgewicht', async () => {
  await open({storage: local(state({ex: {incline: {w: null}}}))});
  await d.act('start');
  await d.page.locator('#startW').fill('40');
  await d.page.keyboard.press('Enter');
  await d.wait(700);
  assert.equal((await d.ex('incline')).w, 40);
});

test('die App startet auch, wenn die Schriften bei schlechtem Netz nicht laden', async () => {
  await open({storage: local(state()), deadFonts: true});
  await d.act('start');
  assert.equal(await d.text('.exname'), 'Schrägbrustpresse');
});

test('bei schlechtem Netz ist der Text sofort lesbar, auch wenn die Schrift noch lädt', async () => {
  await open({storage: local(state()), deadFonts: true});
  await new Promise(r => setTimeout(r, 500));   // echte Zeit, danach richtet sich der Browser bei Schriften
  assert.ok(await d.light('h1') > 50, 'der Titel ist zu sehen');
});

/* ---------- Bildschirm ---------- */
test('der Bildschirm bleibt im Training an und wird nach dem Ende wieder freigegeben', async () => {
  await open({storage: local(state())});
  await d.page.locator('[data-a="start"]').click();
  await d.wait(700);
  assert.equal(await d.locks(), 1);
  await d.sets(19);
  assert.equal(await d.locks(), 0);
});

test('darf der Bildschirm nicht wach bleiben, sagt die App das nur in den ersten Trainings', async () => {
  await open({storage: local(state()), noWake: true});
  await d.act('start');
  assert.match(await d.text('#toast'), /automatische Sperre/);
  await d.wait(3000);
  assert.equal(await d.has('#toast'), false);
  await d.sets(1);
  assert.equal(await d.has('#toast'), false, 'kein zweites Mal');
  await d.close();
  const day = 86400000, list = [1, 2, 3].map(n => session(MONDAY - n * day, 'upper', {lat: [[8, 45]]}));
  await open({storage: local(state(), months(...list)), noWake: true});
  await d.act('start');
  assert.equal(await d.has('#toast'), false, 'nach drei Trainings ist es bekannt');
});

test('auch nach einem schnellen Tipp beim Zurückkehren bleibt am Ende keine Sperre übrig', async () => {
  await open({storage: local(state())});
  await d.act('start');
  await d.background();
  await d.page.evaluate(() => { window.__visible(true); document.querySelector('[data-a="done"]').click(); });
  await d.wait(1000);
  assert.equal(await d.locks(), 1);
  await d.sets(18);
  assert.equal(await d.locks(), 0);
});

test('ein vergessenes Training hält den Bildschirm nicht stundenlang an', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.sets(1);
  assert.equal(await d.locks(), 1);
  await d.wait(10 * 60000);
  assert.equal(await d.locks(), 1);
  await d.page.clock.fastForward(60 * 60000);
  await d.wait(1000);
  assert.equal(await d.locks(), 0);
  await d.sets(1);
  assert.equal(await d.locks(), 1);
});

test('wird das Training auf einem anderen Gerät beendet, darf der Bildschirm hier wieder ausgehen', async () => {
  const cloud = new Cloud({state: state()});
  await open({cloud});
  await d.act('start'); await d.sets(1);
  assert.equal(await d.locks(), 1);
  const other = await Device.create({cloud, now: MONDAY + 60000});
  await other.act('end'); await other.tap('#layer .primary'); await other.wait(500);
  await other.close();
  await d.wait(1000);
  assert.match(await d.text('.primary'), /Lower starten/i);
  assert.equal(await d.locks(), 0);
});

test('ist das Training inzwischen auf einem anderen Gerät gespeichert, schliesst „Verwerfen“ nur das Fenster', async () => {
  const cloud = new Cloud({state: state()});
  await open({cloud});
  await d.act('start'); await d.sets(1); await d.wait(500);
  await d.act('end'); await d.tap('#layer .bad');
  const other = await Device.create({cloud, now: MONDAY + 60000});
  await other.act('end'); await other.tap('#layer .primary'); await other.wait(500);
  await other.close();
  await d.wait(1000);
  await d.tap('#layer .bad');
  assert.equal(await d.page.locator('.sheet').count(), 0);
  assert.equal((await d.sessions()).length, 1);
});

/* ---------- Bedienung ---------- */
test('ein Fenster schliesst, wenn man daneben tippt', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.act('weight');
  /* Safari auf dem iPhone meldet Tipps auf reine Flächen nur mit diesem Zeiger. */
  assert.equal(await d.page.evaluate(() => getComputedStyle(document.querySelector('.overlay')).cursor), 'pointer');
  assert.equal(await d.has('#layer .sheet'), true);
  await d.page.mouse.click(195, 40);
  await d.wait(100);
  assert.equal(await d.page.locator('#layer .sheet').count(), 0);
  assert.equal((await d.ex('incline')).w, 50);
});

test('Plus gedrückt halten zählt das Gewicht zügig hoch', async () => {
  await open({storage: local(state({ex: {incline: {w: null}}}))});
  await d.act('start');
  const plus = d.page.locator('.stepper button').last();
  const box = await plus.boundingBox();
  await d.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await d.page.mouse.down();
  await d.wait(1500);
  await d.page.mouse.up();
  await d.wait(1000);
  const v = Number((await d.page.locator('#startW').inputValue()).replace(',', '.'));
  assert.ok(v >= 15 && v <= 60, `${v} kg nach 1,5 Sekunden`);
  assert.equal(v % 2.5, 0);
});

test('die laufende Pause ist auch auf der Startseite zu sehen', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.sets(1);
  await d.act('tab', 'home');
  assert.match(await d.text('.dock'), /2:2\d/);
});

test('die Leiste zeigt bei jeder Übung, wie weit man ist', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.sets(1); await d.later();
  assert.match(await d.text('.chip:has-text("Schrägbank")'), /1 von 3/);
  assert.match(await d.text('.chip:has-text("Latzug")'), /0 von 3/);
  assert.deepEqual(await d.page.locator('.chip').evaluateAll(all => all.map(el => el.querySelectorAll('.an').length)), [1, 0, 0, 0, 0, 0, 0, 0]);
});

test('im Training lässt sich nichts verschieben, solange alles auf den Bildschirm passt', async () => {
  await open({cloud: new Cloud({state: state()}), viewport: {width: 390, height: 700}});
  await d.wait(2000); await d.act('start'); await d.jump('Trizeps');
  assert.equal(await d.page.evaluate(() => { const m = document.querySelector('#main'); return m.scrollHeight - m.clientHeight; }), 0);
});

test('klemmt das Speichern, steht das im Training oben zwischen den zwei Knöpfen', async () => {
  for (const [width, height] of [[390, 700], [320, 568]]) {
    const cloud = new Cloud({state: state()});
    await open({cloud, viewport: {width, height}});
    await d.wait(1000); await d.act('start');
    cloud.reject = 'quota_exceeded';
    await d.sets(1); await d.wait(3000);
    const m = await d.page.evaluate(() => { const box = s => document.querySelector(s).getBoundingClientRect(); return {text: box('#sync'), links: box('.drei [data-a="tab"]'), rechts: box('[data-a="end"]'), namen: box('.leiste')}; });
    assert.ok(m.text.height > 8 && m.text.top >= 0 && m.text.bottom <= m.namen.top, `${width}: Meldung bei ${m.text.top} bis ${m.text.bottom}`);
    assert.ok(m.text.left >= m.links.right + 4 && m.text.right <= m.rechts.left - 4, `${width}: Meldung von ${m.text.left} bis ${m.text.right}`);
    await d.close();
  }
  d = null;
});

test('ohne Startgewicht ist auch während der Pause der Name der Übung ganz zu sehen und die Restzeit steht da', async () => {
  for (const [width, height] of [[390, 700], [360, 640], [320, 568]]) {
    await open({storage: local(firstTime()), viewport: {width, height}});
    await d.act('start'); await d.sets(3);
    assert.equal(await d.text('.exname'), 'Latzug Obergriff');
    assert.match(await d.text('#restTime'), /^2:(2\d|30)$/);
    const free = await d.page.evaluate(() => document.querySelector('.dock').getBoundingClientRect().top - document.querySelector('.kopf').getBoundingClientRect().bottom);
    assert.ok(free >= 10, `${width} × ${height}: zwischen dem Namen und dem unteren Teil bleiben ${Math.round(free)} Pixel`);
    await d.act('rest-skip');
    assert.equal(await d.has('#restTime'), false);
    await d.close();
  }
  d = null;
});

test('im Training stehen oben immer alle Übungen mit Namen, auch nach dem Scrollen', async () => {
  const names = ['Schrägbank', 'Latzug', 'Schulter', 'Seitheben', 'Pec Deck', 'Trizeps', 'Bizeps', 'Reverse'];
  const seen = () => d.page.evaluate(() => [...document.querySelectorAll('.chip')].filter(el => {
    const b = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
  }).map(el => el.querySelector('span').innerText));
  const S = state({memo: {incline: {v: 'Sitz 4\nLehne 30 Grad\nGriff eng\nFüsse hinten\nSchultern tief\nLangsam ablassen\nNicht federn', u: 1}}});
  await open({viewport: {width: 320, height: 568}, storage: local(S)});
  await d.act('start');
  assert.deepEqual(await seen(), names);
  const scroll = () => d.page.evaluate(() => { const m = document.querySelector('#main'); m.scrollTop = 500; return m.scrollTop; });
  assert.ok(await scroll() > 0, 'hier gibt es etwas zu scrollen');
  assert.deepEqual(await seen(), names);
  await d.sets(3);
  assert.equal(await d.text('.exname'), 'Latzug Obergriff');
  assert.equal(await d.page.evaluate(() => document.querySelector('#main').scrollTop), 0, 'die nächste Übung beginnt oben');
});

test('ein Tipp genau am Ende der Pause trifft nicht den Knopf, der dort neu erscheint', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.sets(1);
  const box = await d.page.locator('[data-a="rest-skip"]').boundingBox();
  const tap = () => d.page.mouse.click(box.x + 20, box.y + box.height / 2);
  const count = async () => (await d.store()).S.active.v.data.incline.sets.length;
  while (await d.has('[data-a="rest-skip"]')) await d.wait(250);
  await tap();
  assert.equal(await count(), 1);
  await d.wait(700);
  await tap();
  assert.equal(await count(), 2, 'danach geht der Knopf wieder');
});

test('ein vergangenes Training zeigt auf Tippen seine Sätze', async () => {
  await open({storage: local(state(), months(session(MONDAY - 86400000, 'upper', {lat: [[8, 45], [7, 45]], pec: [[12, 57.5]]})))});
  await d.act('tab', 'stats');
  const item = d.page.locator('details.past').first();
  await item.locator('summary').click();
  const t = await item.innerText();
  assert.match(t, /Latzug Obergriff/);
  assert.match(t, /45 kg/);
  assert.match(t, /8, 7/);
  assert.match(t, /57,5 kg/);
});

test('ein Training mit zwei Gewichten zeigt beide', async () => {
  await open({storage: local(state(), months(session(MONDAY - 86400000, 'upper', {lat: [[10, 50], [8, 40], [8, 40]]})))});
  await d.act('tab', 'stats');
  await d.tap('details.past summary');
  assert.match(await d.text('details.past'), /50 \/ 40 kg/);
});

test('auch mehr als 30 Trainings lassen sich ansehen', async () => {
  const list = Array.from({length: 35}, (_, i) => session(MONDAY - (i + 1) * 86400000, 'upper', {lat: [[8, 45]]}));
  await open({storage: local(state(), months(...list))});
  await d.act('tab', 'stats');
  assert.equal(await d.page.locator('details.past').count(), 30);
  await d.act('older');
  assert.equal(await d.page.locator('details.past').count(), 35);
  assert.equal(await d.page.locator('[data-a="older"]').count(), 0);
});

/* ---------- Platz auf dem Bildschirm ---------- */
const SIZES = [[320, 568], [360, 640], [375, 667], [390, 760], [412, 860]];
for (const [width, height] of SIZES) {
  test(`${width} × ${height}: nichts läuft seitlich hinaus und die Hauptknöpfe sind ohne Scrollen erreichbar`, async () => {
    const S = state({ex: {incline: {w: 102.5, reps: 10, fails: 3, deload: 92.5}, lat: {w: null}, legpress: {w: 187.5}}, memo: {incline: {v: 'Sitz 4, Lehne 30 Grad, Griff eng, Füsse hinten abstellen', u: 1}}});
    await open({viewport: {width, height}, storage: local(S, months(session(MONDAY - 86400000, 'upper', {incline: [[10, 102.5], [9, 102.5], [8, 102.5]]})))});
    const fits = async where => {
      /* Fenster fahren im neuen Aussehen kurz hoch: erst messen, wenn alles steht. */
      await d.page.evaluate(async () => { await document.fonts.ready; document.getAnimations().forEach(x => x.finish()); });
      const r = await d.page.evaluate(() => {
        const vw = document.documentElement.clientWidth, vh = window.innerHeight, bad = [];
        const texts = el => { const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n; (n = walk.nextNode());) { if (n.parentElement.closest('.vh')) continue; const r = document.createRange(); r.selectNodeContents(n); out.push(...[...r.getClientRects()].filter(q => q.width)); } return out; };
        for (const el of document.querySelectorAll('#app *, #layer *')) {
          if (!el.getClientRects().length) continue;
          const b = el.getBoundingClientRect();
          if (b.right > vw + 0.5 || b.left < -0.5) bad.push(el.tagName + '.' + el.className + ' ' + Math.round(b.left) + '–' + Math.round(b.right));
        }
        for (const el of document.querySelectorAll('button, a.taste, summary')) {
          const b = el.getBoundingClientRect();
          if (!b.width) continue;
          if (el.closest('.dock, nav.tabs, #layer') && (b.bottom > vh + 0.5 || b.top < 0)) bad.push('nicht sichtbar: ' + el.innerText);
          for (const t of texts(el)) if (t.left < b.left + 2 || t.right > b.right - 2) bad.push(`Text zu breit: ${el.innerText} (${Math.round(t.left - b.left)} bis ${Math.round(t.right - b.left)} von ${Math.round(b.width)})`);
        }
        for (const el of document.querySelectorAll('h1, .exname, .chip span, .karte>button b, .karte>button small, .laeuft h2, .laeuft p, .heute li>:first-child, .taste, .primary, .reihe button, .zahl b, .zahl small, .saetze span, .heute b, nav.tabs button')) {
          if (!el.checkVisibility() || el.matches('.mini, .vh')) continue;
          /* In einer Zeile steht, was sich in der Höhe überlappt. „kg“ ist kleiner als die Zahl davor und beginnt darum etwas tiefer. */
          const t = texts(el);
          if (t.length && Math.max(...t.map(q => q.top)) > Math.min(...t.map(q => q.bottom)) - 4) bad.push('bricht um: ' + el.textContent);
          if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === 'hidden') bad.push('abgeschnitten: ' + el.textContent);
        }
        const m = document.querySelector('#main'); if (m && m.scrollWidth > m.clientWidth) bad.push('seitlich schiebbar: ' + m.scrollWidth);
        return bad;
      });
      assert.deepEqual(r, [], where);
    };
    await fits('Start');
    await d.act('start'); await fits('Training mit Vorschlag');
    await d.act('weight'); await fits('Fenster Gewicht'); await d.cancel();
    await d.act('mehr'); await fits('Fenster ⋯'); await d.cancel();
    await d.memo(); await fits('Fenster Notiz'); await d.cancel();
    await d.sets(1); await fits('Training mit Pause');
    await d.sets(2); await fits('Startgewicht mit Pause');
    await d.jump('Schrägbank'); await fits('Übung fertig in der Pause'); await d.ready(); await fits('Übung fertig');
    await d.act('end'); await fits('Fenster Beenden');
    await d.tap('#layer .primary'); await fits('Zusammenfassung');
    await d.act('summary-ok');
    for (const type of ['upper', 'lower']) {
      await d.act('pick', type); await fits('Start ' + type); await d.act('start');
      for (const name of await d.page.locator('.chip > span:first-child').allInnerTexts()) { await d.jump(name); await fits(name); }
      await d.discard();
    }
    for (const v of ['stats', 'plan']) { await d.act('tab', v); await fits(v); }
  });
}
