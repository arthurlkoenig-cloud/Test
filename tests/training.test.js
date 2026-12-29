'use strict';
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

/* Startet Upper und springt zum Latzug (3 × 8, 50 kg, Stufe 2,5). */
async function lat(ex = {}, more = {}) {
  await open({storage: local(state({ex: {lat: ex}, ...more}))});
  await d.act('start');
  await d.jump('Latzug');
}
async function finish() {
  await d.act('end');
  await d.tap('#layer .primary');
}

/* ---------- Ablauf ---------- */
test('ein ganzes Training braucht pro Satz einen Tipp und wird danach gespeichert', async () => {
  await open({storage: local(state())});
  await d.act('start');
  await d.sets(3 + 3 + 2 + 3 + 2 + 2 + 2 + 2);
  assert.match(await d.text('h1'), /Upper gespeichert/);
  const [s] = await d.sessions();
  assert.deepEqual(s.ex.map(e => e.id), PLAN.upper);
  assert.deepEqual(s.ex.map(e => e.sets.length), [3, 3, 2, 3, 2, 2, 2, 2]);
  assert.equal((await d.store()).S.active.v, null);
  await d.act('summary-ok');
  assert.match(await d.text('.primary'), /Lower starten/i);
});

test('ein Doppeltipp zählt nur einen Satz', async () => {
  await lat();
  await d.page.locator('[data-a="done"]').dblclick();
  await d.wait(700);
  assert.equal((await d.store()).S.active.v.data.lat.sets.length, 1);
});

test('eine besetzte Übung lässt sich nach hinten schieben und kommt am Ende wieder dran', async () => {
  await open({storage: local(state())});
  await d.act('start');
  await d.more('Später machen');
  assert.equal(await d.text('.exname'), 'Latzug Obergriff');
  await d.sets(3 + 2 + 3 + 2 + 2 + 2 + 2);
  assert.equal(await d.text('.exname'), 'Schrägbrustpresse');
});

test('nach einem Neustart geht das Training an derselben Stelle weiter', async () => {
  await lat();
  await d.sets(2);
  await d.page.reload();
  await d.wait(100);
  assert.equal(await d.text('.exname'), 'Latzug Obergriff');
  assert.equal(await d.page.locator('.set.ok').count(), 2);
});

/* ---------- Progression ---------- */
test('alle Sätze geschafft: eine Wiederholung mehr', async () => {
  await lat({w: 50, reps: 8});
  await d.sets(3); await finish();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps], [50, 9]);
});

test('obere Zahl erreicht: Gewicht hoch, Wiederholungen zurück auf Start', async () => {
  await lat({w: 50, reps: 12});
  await d.sets(3); await finish();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps], [52.5, 8]);
});

test('mehr Wiederholungen als verlangt zählen, massgebend ist der schwächste Satz', async () => {
  await lat({w: 50, reps: 8});
  for (const plus of [3, 2, 2]) { await d.ready(); for (let i = 0; i < plus; i++) await d.act('reps', 1); await d.act('done'); }
  await finish();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps], [50, 11]);
});

test('nicht geschafft: Gewicht und Wiederholungen bleiben, nach dem dritten Mal kommt ein leichterer Vorschlag', async () => {
  await lat({w: 50, reps: 10, fails: 2});
  await d.sets(2); await d.ready(); await d.act('fail'); await finish();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps, c.fails, c.deload], [50, 10, 3, 45]);
});

test('der leichtere Vorschlag wird beim nächsten Mal angeboten und übernommen', async () => {
  await lat({w: 50, reps: 10, fails: 3, deload: 45});
  assert.match(await d.text('.card.alert'), /45 kg/);
  await d.act('deload-yes');
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps, c.fails, c.deload], [45, 8, 0, null]);
});

test('fehlende Sätze zählen weder als geschafft noch als Fehlversuch', async () => {
  await lat({w: 50, reps: 9, fails: 1});
  await d.sets(2); await finish();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps, c.fails], [50, 9, 1]);
});

test('ist die nächste Stufe mehr als 10 % schwerer, sammelt man zuerst mehr Wiederholungen', async () => {
  await open({storage: local(state({ex: {lateral: {w: 5, reps: 15}}}))});
  await d.act('start'); await d.jump('Seitheben');
  assert.match(await d.text('main'), /erst ab 18 Wiederholungen/);
  await d.sets(3); await finish();
  let c = await d.ex('lateral');
  assert.deepEqual([c.w, c.reps], [5, 16]);
});

test('schwerer mitten in der Übung: das neue Gewicht bleibt', async () => {
  await lat({w: 50, reps: 10});
  await d.sets(1); await d.weight(55); await d.sets(2); await finish();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps], [55, 9]);
});

test('leichter mitten in der Übung gilt nur für heute', async () => {
  await lat({w: 50, reps: 10});
  await d.sets(1); await d.weight(40); await d.sets(2); await finish();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps, c.fails], [50, 10, 1]);
});

test('leichter und dann verworfen: das alte Gewicht ist wieder da', async () => {
  await lat({w: 50, reps: 10});
  await d.sets(1); await d.weight(40);
  await d.discard();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps], [50, 10]);
});

test('leichter und dann alle Sätze rückgängig: das alte Gewicht ist wieder da', async () => {
  await lat({w: 50, reps: 10});
  await d.sets(1); await d.weight(40); await d.sets(1);
  await d.act('undo'); await d.act('undo');
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps], [50, 10]);
});

test('schwerer und dann rückgängig: Gewicht und Ziel des Satzes sind wieder da', async () => {
  await lat({w: 50, reps: 10});
  await d.sets(1); await d.weight(55);
  await d.act('undo');
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps], [50, 10]);
});

test('wer heute schon leichter trainiert als vorgeschlagen, bekommt den Vorschlag nicht mehr', async () => {
  await lat({w: 50, reps: 10, fails: 3, deload: 45});
  await d.sets(1); await d.weight(40);
  assert.equal(await d.page.locator('.card.alert').count(), 0);
});

test('ein falsch eingetragener Satz lässt sich durch Antippen korrigieren', async () => {
  await lat({w: 50, reps: 10});
  await d.act('fail'); await d.sets(2);
  await d.jump('Latzug');
  await d.act('fix', 0);
  await d.page.locator('#newR').fill('10');
  await d.tap('#layer .primary');
  assert.equal(await d.page.locator('.set.ok').count(), 3);
  await finish();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps, c.fails], [50, 11, 0]);
});

test('wird ein Satz nach unten korrigiert, zählt die Übung als nicht geschafft', async () => {
  await lat({w: 50, reps: 10});
  await d.sets(3);
  await d.jump('Latzug');
  await d.act('fix', 2);
  await d.tap('.sheet .stepper button[data-d^="-"]');
  await d.tap('#layer .primary');
  await finish();
  const [s] = await d.sessions(), e = s.ex.find(x => x.id === 'lat');
  assert.deepEqual(e.sets.map(x => x.r), [10, 10, 9]);
  assert.equal(e.res, 'fail');
});

test('nach einer Korrektur zählt beim Zurücknehmen nur noch, was wirklich dasteht', async () => {
  await lat({w: 50, reps: 10});
  await d.act('fail'); await d.sets(1);
  await d.act('fix', 0);
  await d.page.locator('#newR').fill('10');
  await d.tap('#layer .primary');
  await d.act('undo');
  await d.sets(2); await finish();
  assert.equal((await d.ex('lat')).reps, 11);
});

test('"Doch nicht geschafft" lässt sich im Training zurücknehmen', async () => {
  await lat({w: 50, reps: 10});
  await d.sets(3); await d.jump('Latzug'); await d.ready();
  await d.act('mark-fail');
  assert.equal((await d.store()).S.active.v.data.lat.failed, true);
  await d.act('mark-fail');
  await finish();
  assert.deepEqual([(await d.ex('lat')).reps, (await d.ex('lat')).fails], [11, 0]);
});

test('Verwerfen fragt nach, bevor abgehakte Sätze gelöscht werden', async () => {
  await lat();
  await d.sets(2);
  await d.act('end');
  await d.tap('#layer .bad');
  assert.equal((await d.store()).S.active.v?.data.lat.sets.length, 2);
  await d.tap('#layer .bad');
  assert.equal((await d.store()).S.active.v, null);
});

/* ---------- Alle Sätze auf einmal zählen ---------- */
const ALL = '#layer button:has-text("Alle Sätze geschafft")';
async function countAll() {
  await d.act('end');
  await d.tap(ALL);
}

test('"Alle Sätze geschafft" zählt beim Beenden auch die offenen Sätze und steigert wie abgehakt', async () => {
  await lat({w: 50, reps: 12});
  await d.sets(1);
  await countAll();
  assert.match(await d.text('h1'), /Upper gespeichert/);
  const [s] = await d.sessions();
  assert.deepEqual(s.ex.map(e => e.id), PLAN.upper);
  assert.deepEqual(s.ex.map(e => e.sets.length), [3, 3, 2, 3, 2, 2, 2, 2]);
  assert.deepEqual(s.ex[0].sets[2], {r: 6, ok: true, w: 50, goal: 6});
  const [incline, c] = [await d.ex('incline'), await d.ex('lat')];
  assert.deepEqual([incline.w, incline.reps, c.w, c.reps], [50, 7, 52.5, 8]);
  assert.equal((await d.store()).S.active.v, null);
  await d.act('summary-ok');
  assert.match(await d.text('.woche'), /1 von 5 diese Woche/);
});

test('"Alle Sätze geschafft" geht auch ohne einen abgehakten Satz und misst die Zeit bis zum Tipp', async () => {
  await open({storage: local(state())});
  await d.act('start');
  await d.page.clock.fastForward(45 * 60000);
  await countAll();
  assert.match(await d.text('#main'), /19 Sätze\s+in 45 Minuten/);
});

test('am nächsten Tag nachgeholt, dauert das Training nicht die ganze Nacht', async () => {
  await lat();
  await d.sets(1);
  await d.page.clock.fastForward(14 * 3600000);
  await countAll();
  assert.match(await d.text('#main'), /19 Sätze\s+in 1 Minute\s/);
  assert.equal((await d.sessions())[0].t < MONDAY + 60000, true);
});

test('Übungen ohne Startgewicht zählen nicht mit, und das Fenster sagt es', async () => {
  await open({storage: local(state({ex: {triceps: {w: null}, reverse: {w: null}}}))});
  await d.act('start');
  await d.act('end');
  assert.match(await d.text('.sheet'), /2 Übungen haben noch kein Startgewicht und zählen nicht mit\./);
  await d.tap(ALL);
  const [s] = await d.sessions();
  assert.deepEqual(s.ex.map(e => e.id), PLAN.upper.filter(id => id !== 'triceps' && id !== 'reverse'));
  assert.deepEqual([(await d.ex('triceps')).w, (await d.ex('triceps')).reps], [null, 10]);
});

test('fehlen alle Startgewichte, gibt es den Knopf nicht, und das Fenster sagt warum', async () => {
  await open({storage: local(state({w: null}))});
  await d.act('start');
  await d.act('end');
  assert.equal(await d.page.locator(ALL).count(), 0);
  assert.match(await d.text('.sheet'), /8 Übungen haben noch kein Startgewicht\./);
});

test('ist kein Satz mehr offen, gibt es den Knopf nicht', async () => {
  await open({storage: local(state())});
  await d.act('start');
  await d.sets(18);
  await d.act('tab', 'home'); await d.act('tab', 'plan');
  await d.tap('details[data-ex="reverse"] summary');
  await d.page.locator('#f-reverse-sets').fill('1');
  await d.act('tab', 'home'); await d.act('resume');
  await d.act('end');
  assert.match(await d.text('.sheet'), /18 von 18 Sätzen abgehakt/);
  assert.equal(await d.page.locator(ALL).count(), 0);
});

test('ein nicht geschaffter Satz bleibt auch mit "Alle Sätze geschafft" nicht geschafft', async () => {
  await lat({w: 50, reps: 10});
  await d.act('fail');
  await countAll();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps, c.fails], [50, 10, 1]);
  assert.equal((await d.ex('incline')).reps, 7);
});

test('aus Versehen alle gezählt: zurück im Training stehen nur die selbst abgehakten Sätze', async () => {
  await lat({w: 50, reps: 12});
  await d.sets(1);
  await countAll();
  await d.failAfter('lat');
  await d.act('reopen');
  assert.equal((await d.sessions()).length, 0);
  const {S} = await d.store();
  assert.deepEqual(Object.keys(S.active.v.data), ['lat']);
  assert.deepEqual([S.active.v.data.lat.sets.length, S.active.v.data.lat.failed], [1, false]);
  assert.deepEqual([S.ex.lat.w, S.ex.lat.reps, S.ex.lat.fails, S.ex.incline.reps], [50, 12, 0, 6]);
  assert.match(await d.text('.chip[aria-current]'), /^Latzug\s+1 von 3 Sätzen$/);
  await d.act('undo');
  assert.equal((await d.store()).S.active.v.data.lat.sets.length, 0);
});

test('ein Doppeltipp auf "Alle Sätze geschafft" stellt in der Zusammenfassung nichts um', async () => {
  await open({storage: local(state())});
  await d.act('start');
  await d.act('end');
  await d.page.locator(ALL).click();
  await d.page.locator('details.weiter summary').first().click();
  await d.page.locator('.mini').first().click();
  assert.equal((await d.ex('incline')).fails, 0);
  await d.wait(700);
  await d.page.locator('.mini').first().click();
  assert.equal((await d.ex('incline')).fails, 1);
});

test('"Speichern" auf der Startseite wirft ein Training ohne abgehakte Sätze nicht weg, sondern fragt nach', async () => {
  await open({storage: local(state())});
  await d.act('start');
  await d.act('tab', 'home');
  await d.act('save-open');
  await d.tap(ALL);
  assert.equal((await d.sessions())[0].ex.length, 8);
});

/* ---------- Reihenfolge der Tage ---------- */
test('jede Woche beginnt mit Upper, auch wenn die letzte Woche unvollständig war', async () => {
  const day = 86400000;
  await open({storage: local(state({ptr: {v: 3, u: MONDAY - 3 * day}}), months(...[7, 6, 5].map((n, i) => session(MONDAY - n * day, i % 2 ? 'lower' : 'upper', {pec: [[12, 50]]}))))});
  assert.equal((await d.page.locator('.plate').allInnerTexts()).join(''), 'UpperLowerUpperLowerUpper');
  assert.match(await d.text('.primary'), /Upper starten/i);
  await d.act('start'); await d.sets(19); await d.act('summary-ok');
  assert.match(await d.text('.primary'), /Lower starten/i);
});

test('innerhalb der Woche geht es dort weiter, wo man aufgehört hat', async () => {
  const day = 86400000, wednesday = MONDAY + 2 * day;
  await open({now: wednesday, storage: local(state({ptr: {v: 2, u: MONDAY + day}}), months(session(MONDAY, 'upper', {pec: [[12, 50]]}), session(MONDAY + day, 'lower', {abs: [[12, 50]]})))});
  assert.equal((await d.page.locator('.plate').allInnerTexts()).join(''), 'UpperLowerUpperLowerUpper');
  assert.match(await d.text('.primary'), /Upper starten/i);
});

test('im Modus "Start + 2" steigt das Gewicht nie erst oberhalb der oberen Zahl', async () => {
  await lat({w: 50, reps: 8, min: 8, max: 9}, {mode: {v: 'plus2', u: MONDAY - 1000}});
  for (let i = 0; i < 3; i++) { await d.ready(); await d.act('reps', 1); await d.act('done'); }
  await finish();
  const c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps], [52.5, 8]);
});

/* ---------- Plan ändern ---------- */
async function edit(id, field, value) {
  await d.act('tab', 'plan');
  const det = d.page.locator(`details[data-ex="${id}"]`);
  if (!(await det.getAttribute('open') !== null)) await det.locator('summary').click();
  await d.page.locator(`#f-${id}-${field}`).fill(String(value));
  await d.page.locator(`#f-${id}-${field}`).blur();
  await d.wait(50);
}

test('Start-Wiederholungen senken wirft den erreichten Stand nicht zurück', async () => {
  await open({storage: local(state({ex: {lat: {w: 50, reps: 11}}}))});
  await edit('lat', 'min', 6);
  const c = await d.ex('lat');
  assert.deepEqual([c.min, c.reps], [6, 11]);
});

test('wer wegen eines grossen Gewichtssprungs mehr Wiederholungen sammelt, behält sie beim Ändern der oberen Zahl', async () => {
  await open({storage: local(state({ex: {lateral: {w: 5, reps: 17}}}))});
  await edit('lateral', 'max', 16);
  const c = await d.ex('lateral');
  assert.deepEqual([c.max, c.reps], [16, 17]);
});

test('Start-Wiederholungen gelten sofort, wenn man noch am Start steht', async () => {
  await open({storage: local(state({ex: {lat: {w: 50, reps: 8}}}))});
  await edit('lat', 'min', 6);
  const c = await d.ex('lat');
  assert.deepEqual([c.min, c.reps], [6, 6]);
});

test('unmögliche Zahlen im Plan werden abgelehnt und das Feld zeigt wieder den alten Wert', async () => {
  await open({storage: local(state())});
  await edit('lat', 'sets', 40);
  assert.equal((await d.ex('lat')).sets, 3);
  assert.equal(await d.page.locator('#f-lat-sets').inputValue(), '3');
});

/* ---------- Pause ---------- */
test('nach der Pause kommt genau ein Ton, auch wenn die App erst danach wieder offen ist', async () => {
  await lat();
  await d.sets(1);
  assert.equal(await d.tones(), 0);
  await d.wait(150000);
  assert.equal(await d.tones(), 1);
  assert.equal(await d.text('.vorbei'), 'Pause vorbei');
  assert.equal(await d.has('#restTime'), false);
});

test('der Timer stimmt nach einem App-Wechsel', async () => {
  await lat();
  await d.sets(1);
  await d.background();
  await d.page.clock.fastForward(60000);
  await d.foreground();
  assert.match(await d.text('#restTime'), /^1:(2[6-9]|30)$/);
});

test('−15 nach dem Pausenende piept nicht noch einmal', async () => {
  await lat();
  await d.sets(1);
  await d.wait(151000);
  assert.equal(await d.has('[data-a="rest"][data-v="-15"]'), false);
  assert.equal(await d.tones(), 1);
});

test('+15 nach dem Pausenende startet nochmals 15 Sekunden', async () => {
  await lat();
  await d.sets(1);
  await d.wait(151000);
  await d.act('rest', 15);
  assert.match(await d.text('#restTime'), /^0:1[45]$/);
  await d.wait(16000);
  assert.equal(await d.tones(), 2);
});

/* ---------- Nach dem Training ---------- */
test('vertippt: zurück ins Training stellt den letzten Satz wieder zur Wahl', async () => {
  await open({storage: local(state())});
  await d.act('start');
  await d.sets(19);
  await d.act('reopen');
  assert.equal(await d.text('.exname'), 'Reverse Pec Deck');
  assert.equal((await d.sessions()).length, 0);
  await d.act('fail');
  const [s] = await d.sessions();
  assert.equal(s.ex.at(-1).res, 'fail');
});

test('lädt das Handy die Seite nach dem letzten Satz neu, ist die Zusammenfassung noch da', async () => {
  await open({storage: local(state())});
  await d.act('start'); await d.sets(19);
  await d.page.reload(); await d.wait(100);
  assert.match(await d.text('h1'), /Upper gespeichert/);
  await d.act('reopen');
  assert.equal(await d.text('.exname'), 'Reverse Pec Deck');
});

test('"Nicht geschafft" in der Zusammenfassung lässt sich zurücknehmen', async () => {
  await lat({w: 50, reps: 10});
  await d.sets(3); await finish();
  await d.failAfter('lat');
  let c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps, c.fails], [50, 10, 1]);
  await d.failAfter('lat');
  c = await d.ex('lat');
  assert.deepEqual([c.w, c.reps, c.fails], [50, 11, 0]);
});

/* ---------- Übersicht ---------- */
test('der Wochen-Streak zählt Wochen mit fünf Trainings, die laufende Woche erst wenn sie voll ist', async () => {
  const day = 86400000, list = [];
  for (const week of [1, 2]) for (let i = 0; i < 5; i++) list.push(session(MONDAY - week * 7 * day + i * day, i % 2 ? 'lower' : 'upper', {lat: [[8, 45]]}));
  list.push(session(MONDAY - 3 * 7 * day, 'upper', {lat: [[8, 45]]}));
  await open({storage: local(state(), months(...list))});
  assert.match(await d.text('.woche'), /0 von 5 diese Woche\s+Streak: 2 Wochen/);
  await d.act('tab', 'stats');
  const stats = await d.page.locator('.stat b').allInnerTexts();
  assert.deepEqual(stats, ['0/5', '2', '11']);
});

test('ein gelöschtes Training verschwindet aus Zähler und Verlauf', async () => {
  await open({storage: local(state(), months(session(MONDAY - 86400000, 'upper', {lat: [[8, 45]]})))});
  await d.act('tab', 'stats');
  await d.tap('details.past summary');
  await d.act('delete');
  await d.tap('#layer .bad');
  assert.equal((await d.sessions()).length, 0);
  assert.deepEqual(await d.page.locator('.stat b').allInnerTexts(), ['0/5', '0', '0']);
});
