'use strict';
const {test, after, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const {until, Cloud, Device, shutdown, state, local, session, months, MONDAY} = require('./harness');

let open = [];
const device = async o => { const d = await Device.create(o); open.push(d); return d; };
afterEach(async () => {
  const errors = open.flatMap(d => d.errors);
  for (const d of open) await d.close();
  open = [];
  assert.deepEqual(errors, [], 'keine Skriptfehler');
});
after(shutdown);

const DAY = 86400000;
const docs = (S, logs = {}) => Object.assign({state: S}, ...Object.entries(logs).map(([m, s]) => ({['log-' + m]: {s}})));

/* ---------- Cloud ---------- */
test('bestehende Daten werden unverändert geladen und beim blossen Öffnen nicht neu geschrieben', async () => {
  const S = state({ex: {lat: {w: 45}, ohp: {w: 22.5}, pec: {w: 57.5}, abs: {w: null, u: 0}}});
  const cloud = new Cloud(docs(S, months(session(MONDAY - DAY, 'upper', {lat: [[8, 45], [8, 45], [8, 45]]}))));
  const d = await device({cloud});
  await d.wait(1000);
  assert.match(await d.text('li:has-text("Latzug")'), /45 kg/);
  assert.match(await d.text('li:has-text("Pec Deck")'), /57,5 kg/);
  assert.equal(cloud.writes.length, 0);
  const {S: mine} = await d.store();
  assert.deepEqual(mine.ex, S.ex);
});

test('ein neues Gerät wartet auf die Cloud, bevor ein Training starten kann', async () => {
  const cloud = new Cloud(docs(state()));
  cloud.offline = true;
  const d = await device({cloud});
  assert.equal(await d.page.locator('.primary').isDisabled(), true);
  cloud.offline = false;
  await cloud.deliver(d.page);
  assert.equal(await d.page.locator('.primary').isDisabled(), false);
});

test('ein Training vom Handy erscheint auf dem zweiten Gerät', async () => {
  const cloud = new Cloud(docs(state()));
  const phone = await device({cloud}), laptop = await device({cloud});
  await phone.act('start');
  await phone.sets(19);
  await phone.wait(1000); await laptop.wait(1000);
  assert.equal((await laptop.sessions()).length, 1);
  assert.equal((await laptop.ex('lat')).reps, 9);
  assert.equal(cloud.sessions().length, 1);
});

test('ohne Netz abgehakte Sätze werden von selbst nachgeholt', async () => {
  const cloud = new Cloud(docs(state()));
  const d = await device({cloud});
  await d.act('start');
  cloud.offline = true;
  await d.sets(2);
  await d.wait(5000);
  const saved = () => (cloud.docs.state.active.v?.data.incline?.sets || []).length;
  assert.equal(saved(), 0);
  cloud.offline = false;
  await d.wait(90000);
  assert.equal(saved(), 2);
});

test('ohne Netz steht im Training ein ruhiger Hinweis, keine Fehlermeldung', async () => {
  const cloud = new Cloud(docs(state()));
  const d = await device({cloud});
  await d.act('start');
  cloud.offline = true;
  await d.sets(1);
  await d.wait(3000);
  assert.match(await d.text('#sync'), /Offline/);
  assert.equal(await d.page.locator('#sync.warn').count(), 0);
});

test('bricht die Verbindung zur Cloud ab, verbindet sich die App neu und speichert weiter', async () => {
  const cloud = new Cloud(docs(state()));
  const d = await device({cloud});
  await d.act('start');
  await cloud.breakListeners('unavailable');
  await d.wait(120000);
  assert.equal(cloud.subscriptions, 2);
  cloud.docs.state.ex.lat = {...cloud.docs.state.ex.lat, w: 70, u: MONDAY + 3600000};
  await cloud.deliver(d.page);
  assert.equal((await d.ex('lat')).w, 70);
});

test('ein Tab, der lange schlief, überschreibt beim Speichern nicht den Fortschritt vom Handy', async () => {
  const cloud = new Cloud(docs(state()));
  const laptop = await device({cloud}), phone = await device({cloud});
  await laptop.wait(500);
  cloud.sleep(laptop.page);
  await phone.act('start'); await phone.sets(19); await phone.wait(1000);
  await phone.close(); open = [laptop];
  assert.equal(cloud.docs.state.ex.lat.reps, 9);
  await laptop.act('tab', 'plan'); await laptop.act('sound'); await laptop.wait(1000);
  assert.equal(cloud.docs.state.sound.v, false);
  assert.equal(cloud.docs.state.ex.lat.reps, 9, 'der Fortschritt vom Handy ist noch da');
  assert.equal((await laptop.ex('lat')).reps, 9);
});

test('entzogener Zugriff führt nicht zu endlosen Versuchen, die Daten bleiben auf dem Gerät', async () => {
  const cloud = new Cloud(docs(state()));
  const d = await device({cloud});
  await d.act('start');
  await cloud.breakListeners('revoked');
  cloud.reject = 'revoked';
  await d.sets(2);
  const before = cloud.writes.length;
  await d.wait(600000);
  assert.ok(cloud.writes.length - before <= 1, `${cloud.writes.length - before} weitere Versuche`);
  assert.equal(cloud.subscriptions, 1);
  assert.equal((await d.store()).S.active.v.data.incline.sets.length, 2);
  assert.match(await d.text('#sync'), /diesem Gerät/);
});

test('fehlt der Zugriff schon beim Start, verspricht die App kein Nachholen', async () => {
  const cloud = new Cloud(docs(state()));
  cloud.offline = true;
  const d = await device({cloud});
  await cloud.breakListeners('revoked');
  await d.wait(20000);
  assert.match(await d.text('#sync'), /Nur auf diesem Gerät/);
});

test('ist die Cloud voll, sagt die App das deutlich', async () => {
  const cloud = new Cloud(docs(state()));
  const d = await device({cloud});
  await d.act('start');
  cloud.reject = 'quota_exceeded';
  await d.sets(1);
  await d.wait(3000);
  assert.equal(await d.page.locator('#sync.warn').count(), 1);
});

/* ---------- Gerät ---------- */
test('zwei offene Tabs überschreiben sich gegenseitig nicht', async () => {
  const d = await device({storage: local(state())});
  const second = await d.tab();
  await d.act('start');
  await d.sets(1);
  await until(() => second.evaluate(() => document.body.innerText.includes('läuft noch')));
  await d.act('tab', 'plan', second);
  await d.act('sound', null, second);
  const {S} = await d.store();
  assert.equal(S.sound.v, false);
  assert.equal(S.active.v?.data.incline.sets.length, 1, 'der abgehakte Satz ist noch da');
});

test('kann der Browser nichts speichern und fehlt die Cloud, warnt die App', async () => {
  const d = await device({brokenStorage: true});
  await d.wait(100);
  assert.match(await d.text('#sync'), /nicht gespeichert/i);
  assert.equal(await d.page.locator('#sync.warn').count(), 1);
});

test('beschädigte Einträge machen die App nicht unbrauchbar', async () => {
  const S = state({ex: {lat: {w: 'abc', reps: null, sets: 0, step: -1, rest: 'x'}, incline: {w: 60, reps: 8}}});
  S.active = {v: {id: 'x', type: 'lower', start: MONDAY, last: MONDAY, cur: 99, data: {legpress: {sets: 'kaputt'}}}, u: MONDAY};
  S.ptr = {v: 77, u: MONDAY};
  const logs = {'2026-02': {a: {id: 'a', t: MONDAY - DAY, e: MONDAY - DAY, type: 'upper', u: 1}, b: null, c: session(MONDAY - 2 * DAY, 'upper', {lat: [[8, 45]]})}};
  const d = await device({storage: local(S, logs)});
  assert.equal(await d.text('.exname'), '45°-Beinpresse');
  await d.sets(1);
  for (const v of ['home', 'stats', 'plan']) { await d.act('tab', v); assert.ok((await d.text('main')).length > 50, v); }
  assert.doesNotMatch(await d.text('main'), /NaN|undefined|null/);
  const {S: mine} = await d.store();
  assert.equal(mine.ex.incline.w, 60);
  assert.deepEqual([mine.ex.lat.w, mine.ex.lat.reps, mine.ex.lat.sets], [null, 8, 3]);
});

test('eigene Notizen werden als Text gezeigt, nie als HTML ausgeführt', async () => {
  const d = await device({storage: local(state({memo: {incline: {v: '<img src=x onerror="document.title=1">', u: 1}}}))});
  await d.act('start');
  assert.match(await d.text('.memo'), /<img src=x/);
  assert.equal(await d.page.locator('.memo img').count(), 0);
});

/* ---------- Sicherung ---------- */
async function backupText(d) {
  await d.act('tab', 'plan');
  await d.act('backup');
  return d.page.locator('#backupText').inputValue();
}
async function restore(d, text) {
  await d.act('tab', 'plan');
  await d.act('restore');
  await d.page.locator('#restoreText').fill(text);
  await d.tap('#layer .primary');
}

test('eine Sicherung stellt auf einem leeren Gerät alles wieder her', async () => {
  const old = await device({storage: local(state({ex: {lat: {w: 72.5, reps: 11}}, memo: {lat: {v: 'Sitz 4', u: 5}}}),
    months(session(MONDAY - DAY, 'upper', {lat: [[10, 72.5]]})))});
  const text = await backupText(old);
  const fresh = await device({});
  await restore(fresh, text);
  const c = await fresh.ex('lat');
  assert.deepEqual([c.w, c.reps], [72.5, 11]);
  assert.equal((await fresh.sessions()).length, 1);
  assert.equal((await fresh.store()).S.memo.lat.v, 'Sitz 4');
});

test('eine alte Sicherung überschreibt keine neueren Werte', async () => {
  const d = await device({storage: local(state({ex: {lat: {w: 50}}}))});
  const text = await backupText(d);
  await d.cancel();
  await d.act('tab', 'home');
  await d.act('start'); await d.jump('Latzug'); await d.weight(60);
  await d.act('tab', 'home');
  await restore(d, text);
  assert.equal((await d.ex('lat')).w, 60);
});

test('eine Sicherung holt ein gelöschtes Training zurück', async () => {
  const d = await device({storage: local(state(), months(session(MONDAY - DAY, 'upper', {lat: [[8, 45]]})))});
  const text = await backupText(d);
  await d.cancel();
  await d.act('tab', 'stats');
  if (await d.page.locator('details.past').count()) await d.tap('details.past summary');
  await d.act('delete'); await d.tap('#layer .bad');
  assert.equal((await d.sessions()).length, 0);
  await restore(d, text);
  assert.equal((await d.sessions()).length, 1);
});

test('eine Sicherung lässt sich als Datei speichern und wieder einlesen, auch in die Cloud', async () => {
  const old = await device({cloud: new Cloud(docs(state({ex: {lat: {w: 72.5}}}), months(session(MONDAY - DAY, 'upper', {lat: [[8, 72.5]]})))), downloads: true});
  await old.act('tab', 'plan');
  await old.act('backup');
  await old.act('backup-file');
  const [file] = await old.page.evaluate(() => window.__saved);
  assert.match(file.filename, /^satz-fuer-satz-2026-03-02\.json$/);
  const cloud = new Cloud();
  const fresh = await device({cloud});
  await fresh.act('tab', 'plan');
  await fresh.act('restore');
  await fresh.page.locator('#restoreFile').setInputFiles({name: file.filename, mimeType: 'application/json', buffer: Buffer.from(file.data)});
  await until(async () => (await fresh.page.locator('#restoreText').inputValue()).length > 0);
  await fresh.tap('#layer .primary');
  await fresh.wait(1000);
  assert.equal((await fresh.ex('lat')).w, 72.5);
  assert.equal(cloud.docs.state.ex.lat.w, 72.5);
  assert.equal(cloud.sessions().length, 1);
});

test('die Sicherung lässt sich kopieren; verweigert das der Browser, sagt die App, was zu tun ist', async () => {
  const d = await device({storage: local(state())});
  const text = await backupText(d);
  assert.equal(await d.has('#backupText'), false, 'der Rohtext verwirrt nur');
  await d.page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async t => { window.__copied = t; }}}));
  await d.act('backup-copy');
  assert.equal(await d.page.evaluate(() => window.__copied), text);
  assert.match(await d.text('#toast'), /Kopiert/);
  await d.page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async () => { throw new Error('denied'); }}}));
  await d.act('backup-copy');
  assert.match(await d.text('#toast'), /von Hand/);
  assert.equal(await d.has('#backupText'), true);
});

test('eine falsche Datei wird abgelehnt, ohne etwas zu verändern', async () => {
  const d = await device({storage: local(state({ex: {lat: {w: 50}}}))});
  const before = await d.store();
  for (const bad of ['Hallo', '{"a":1}', '[]']) {
    await restore(d, bad);
    assert.match(await d.text('#toast'), /keine Sicherung/i);
    if (await d.has('#layer .sheet')) await d.cancel();
  }
  assert.deepEqual((await d.store()).S.ex, before.S.ex);
});
