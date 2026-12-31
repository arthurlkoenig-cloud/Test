'use strict';
/* Testumgebung: echter Chromium im Handyformat, steuerbare Uhr und eine nachgebaute Claude-Datenbank.
   Mit APP_HTML=/pfad/zur/datei.html läuft dieselbe Suite gegen eine andere Version der App. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const APP = process.env.APP_HTML || path.join(__dirname, '..', 'satz-fuer-satz.html');
const ORIGIN = 'https://satz.test/';
const KEY = 'satz-fuer-satz-v1';
const MONDAY = new Date('2026-03-02T17:00:00+01:00').getTime();

let browser = null;
const launch = async () => (browser = browser || await chromium.launch());
const shutdown = async () => { if (browser) await browser.close(); browser = null; };

/* ---------- Nachgebaute Datenbank (liegt in Node, damit sich mehrere Geräte sie teilen) ---------- */
class Cloud {
  constructor(docs = {}) {
    this.docs = JSON.parse(JSON.stringify(docs));
    this.pages = new Set();
    this.offline = false;      // Schreiben scheitert mit "unavailable", neue Abos bekommen keine Antwort
    this.reject = null;        // fester Fehlercode für Schreibversuche, z. B. "quota_exceeded"
    this.writes = [];
    this.subscriptions = 0;
  }
  async handle(page, op, id, body) {
    if (op === 'subscribe') {
      this.subscriptions++;
      this.pages.add(page);
      if (!this.offline) await this.deliver(page);
      return null;
    }
    if (op === 'get') return this.offline ? {code: 'unavailable', message: 'offline'} : {body: this.docs[id] || null};
    this.writes.push({id, ok: !this.offline && !this.reject});
    if (this.offline) return {code: 'unavailable', message: 'offline'};
    if (this.reject) return {code: this.reject, message: this.reject};
    this.docs[id] = body;
    for (const p of this.pages) await this.deliver(p);
    return null;
  }
  async deliver(page) {
    if (page.isClosed()) { this.pages.delete(page); return; }
    await page.evaluate(d => window.__deliver && window.__deliver(d), this.docs).catch(() => {});
  }
  /* Das Gerät bekommt keine Änderungen mehr mit, wie ein Tab im Ruhezustand. Speichern kann es noch. */
  sleep(page) { this.pages.delete(page); }
  /* Beendet alle Abos mit einem Fehler, wie es die Plattform beschreibt. */
  async breakListeners(code) {
    for (const p of this.pages) await p.evaluate(c => window.__break(c), code);
    this.pages.clear();
  }
  sessions() {
    return Object.keys(this.docs).filter(k => k.startsWith('log-'))
      .flatMap(k => Object.values(this.docs[k].s)).filter(s => !s.del);
  }
}

/* Läuft im Browser vor der App. */
function shim({withCloud, brokenStorage, hot, downloads, noWake}) {
  const subs = new Set();
  let known = null;
  const snapshot = (docs, meta) => ({
    docs: Object.keys(docs).sort().map(id => ({id, exists: true, data: () => Object.freeze(JSON.parse(JSON.stringify(docs[id]))), metadata: meta})),
    size: Object.keys(docs).length, empty: !Object.keys(docs).length, docChanges: () => [], metadata: meta
  });
  window.__deliver = docs => { known = docs; subs.forEach(s => s.next(snapshot(docs, {fromCache: false, hasPendingWrites: false}))); };
  window.__break = code => { const all = [...subs]; subs.clear(); all.forEach(s => s.error && s.error({code, message: code})); };
  if (withCloud) {
    const db = {collection: p => ({
      path: p,
      doc: id => ({id, path: p + '/' + id, set: async data => {
        const body = JSON.parse(JSON.stringify(data));
        subs.forEach(s => s.next(snapshot({...(known || {}), [id]: body}, {fromCache: !known, hasPendingWrites: true})));
        const err = await window.__cloud('set', id, body);
        if (err) throw err;
      }, get: async () => {
        const r = await window.__cloud('get', id);
        if (r.code) throw r;
        return {id, exists: !!r.body, data: () => r.body ? Object.freeze(r.body) : undefined, metadata: {fromCache: false, hasPendingWrites: false}};
      }}),
      onSnapshot: (next, error) => {
        const s = {next, error};
        subs.add(s);
        window.__cloud('subscribe');
        return () => subs.delete(s);
      }
    })};
    const user = {id: async () => 'u_test', me: async () => ({id: 'u_test'})};
    window.__saved = [];
    const files = downloads && {save: async f => { window.__saved.push(f); return {status: 'saved'}; }};
    window.claude = {use: async name => ({db, user, downloads: files})[name] || null};
    /* Update der Seite, während sie offen ist: Zustand sichern, neu laden, wieder anbieten.
       hot = 'stumm' antwortet nie, 'spät' erst auf window.__answer(). */
    if (hot) {
      let keep = null;
      window.claude.hot = {
        data: {},
        snapshot: fn => { keep = fn; },
        ready: async cb => {
          window.__answer = () => cb(JSON.parse(sessionStorage.getItem('__hot') || '{}'));
          if (hot === 'ja') window.__answer();
        }
      };
      window.__update = () => { sessionStorage.setItem('__hot', JSON.stringify(keep())); location.reload(); };
    }
  }
  /* Ton, Vibration und Bildschirmsperre aufzeichnen statt ausführen. */
  window.__tones = []; window.__buzz = []; window.__locks = 0;
  window.AudioContext = window.webkitAudioContext = class {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    createBuffer() { return {}; }
    createBufferSource() { return {connect() {}, start() {}}; }
    createGain() { return {gain: {setValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect() {}}; }
    createOscillator() { return {frequency: {}, connect() {}, stop() {}, start() { window.__tones.push(Date.now()); }}; }
  };
  Object.defineProperty(navigator, 'vibrate', {configurable: true, value: p => { window.__buzz.push(p); return true; }});
  /* Wie im Browser: die Sperre kommt mit etwas Verzögerung und fällt weg, sobald die Seite im Hintergrund ist. */
  const locks = new Set();
  Object.defineProperty(window, '__locks', {get: () => locks.size});
  Object.defineProperty(navigator, 'wakeLock', {configurable: true, value: {request: async () => {
    if (noWake) throw new DOMException('not allowed in this document', 'NotAllowedError');   // so antwortet die Ansicht von Claude
    await new Promise(r => setTimeout(r, 200));
    const lock = {released: false, addEventListener() {}, release() { this.released = true; locks.delete(this); return Promise.resolve(); }};
    locks.add(lock);
    return lock;
  }}});
  let visible = 'visible';
  Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => visible});
  window.__visible = v => {
    visible = v ? 'visible' : 'hidden';
    if (!v) [...locks].forEach(l => l.release());
    document.dispatchEvent(new Event('visibilitychange'));
  };
  /* Manche Browser melden "change" nicht, wenn ein aktives Feld beim Neuzeichnen verschwindet. */
  window.__silentRemoval = () => {
    const set = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML').set;
    const mute = e => e.stopImmediatePropagation();
    const stumm = f => function (...args) {
      window.addEventListener('change', mute, true);
      try { return f.apply(this, args); } finally { window.removeEventListener('change', mute, true); }
    };
    Object.defineProperty(Element.prototype, 'innerHTML', {configurable: true, set: stumm(set)});
    Element.prototype.remove = stumm(Element.prototype.remove);
  };
  if (brokenStorage) Object.defineProperty(window, 'localStorage', {configurable: true, get() { throw new DOMException('denied', 'SecurityError'); }});
}

/* ---------- Gerät ---------- */
class Device {
  static async create({cloud = null, storage = null, now = MONDAY, viewport = {width: 390, height: 760}, brokenStorage = false, hot = null, downloads = false, deadFonts = false, noWake = false, deviceScaleFactor = 1} = {}) {
    const ctx = await (await launch()).newContext({viewport, deviceScaleFactor, hasTouch: true, isMobile: true, locale: 'de-CH', timezoneId: 'Europe/Zurich'});
    const d = new Device();
    Object.assign(d, {ctx, cloud, now, errors: []});
    await ctx.route('**/*', r => r.request().url() === ORIGIN
      ? r.fulfill({contentType: 'text/html; charset=utf-8', body: fs.readFileSync(APP, 'utf8')})
      : !r.request().url().endsWith('/schrift.woff2') ? r.abort()
      : deadFonts ? null : r.fulfill({contentType: 'font/woff2', body: fs.readFileSync(path.join(path.dirname(APP), 'schrift.woff2'))}));
    await ctx.exposeBinding('__cloud', ({page}, op, id, body) => cloud && cloud.handle(page, op, id, body));
    await ctx.addInitScript(shim, {withCloud: !!cloud, brokenStorage, hot, downloads, noWake});
    if (storage) await ctx.addInitScript(([k, v]) => {
      if (!sessionStorage.getItem('__seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); }
    }, [KEY, JSON.stringify(storage)]);
    d.page = await d.tab();
    return d;
  }
  /* Weiterer Tab auf demselben Gerät (gemeinsamer localStorage). */
  async tab() {
    const page = await this.ctx.newPage();
    page.setDefaultTimeout(3000);
    page.on('pageerror', e => this.errors.push(e.message));
    await page.clock.install({time: this.now});
    await page.goto(ORIGIN, {waitUntil: 'domcontentloaded'});
    await page.clock.pauseAt(this.now + 1000);
    await this.settle(page);
    return page;
  }
  /* Die Uhr der App steht still, bis ein Test sie weiterdreht. Bewegungen laufen dagegen in echter Zeit: Sie springen hier ans Ende. */
  async wait(ms, page = this.page) { await page.clock.runFor(ms); await this.settle(page); }
  settle(page = this.page) {
    return page.evaluate(async () => { for (let i = 0; i < 3; i++) { document.getAnimations().forEach(a => a.finish()); await null; await null; } });
  }
  /* Tippen und danach die kurze Doppeltipp-Sperre abwarten. */
  async tap(sel, page = this.page) { await page.locator(sel).first().click(); await this.wait(700, page); }
  /* Die Einstellungen im Plan sind eingeklappt: Zuerst geht ihre Zeile auf. */
  async act(name, v, page = this.page) {
    const row = {mode: 'steigern', sound: 'ton', beep: 'ton', backup: 'sicherung', restore: 'sicherung'}[name], sel = `[data-a="${name}"]${v == null ? '' : `[data-v="${v}"]`}`;
    if (row && !await this.has(sel, page)) await this.tap(`details[data-ex="${row}"] summary`, page);
    await this.tap(sel, page);
  }
  /* Was hinter „⋯“ liegt: Video, Notiz, gemachte Sätze, später machen. In der Pause auch das Gewicht. */
  async mehr(text) { await this.act('mehr'); await this.tap(`#layer .taste:has-text("${text}")`); }
  later() { return this.mehr('Später machen'); }
  memo() { return this.mehr('Notiz'); }
  async fix(i) { await this.mehr('Gemachte Sätze ändern'); await this.tap(`#layer .taste:has-text("Satz ${i + 1}:")`); }
  text(sel, page = this.page) { return page.locator(sel).first().innerText(); }
  has(sel, page = this.page) { return page.locator(sel).first().isVisible(); }
  async store(page = this.page) { return JSON.parse(await page.evaluate(k => localStorage.getItem(k), KEY)); }
  async ex(id) { return (await this.store()).S.ex[id]; }
  async sessions() {
    const {logs} = await this.store();
    return Object.values(logs).flatMap(m => Object.values(m)).filter(s => !s.del).sort((a, b) => a.t - b.t);
  }
  /* n Sätze der aktuellen Übung mit "Satz gemacht" abhaken. */
  async sets(n) { for (let i = 0; i < n; i++) await this.act('done'); }
  /* Gewicht im Training über das Fenster ändern. */
  async weight(kg) {
    await (await this.has('[data-a="weight"]') ? this.act('weight') : this.mehr('Gewicht ändern'));
    await this.page.locator('#newW').fill(String(kg).replace('.', ','));
    await this.tap('#layer .primary');
  }
  /* Über "Beenden" verwerfen, samt Rückfrage. */
  async discard() {
    await this.act('end');
    for (let i = 0; i < 2 && await this.page.locator('#layer .bad').count(); i++) await this.tap('#layer .bad');
  }
  cancel() { return this.tap('.sheet > button:last-of-type'); }
  async jump(name) { await this.tap(`.chip:has-text("${name}")`); }
  /* Die grossen Striche der aktuellen Übung: wie viele Sätze geschafft sind. */
  good() { return this.page.locator('.saetze .an:not(.nein)').count(); }
  /* Die fünf Tage der Woche oben auf der Startseite, der Reihe nach. */
  async days() { return (await this.page.locator('.woche i').evaluateAll(all => all.map(el => el.getAttribute('aria-label').split(' ')[0]))).join(''); }
  /* In der Pause steht statt „Nicht geschafft“ „Pause beenden“. Wer früher weitermacht, tippt zuerst darauf. */
  async ready() { if (await this.has('[data-a="rest-skip"]')) await this.act('rest-skip'); }
  /* Die Wertung nach dem Training liegt hinter einem Tipp auf die Zeile. */
  async failAfter(id) {
    const row = `details[data-ex^="r"][data-ex$="${id}"]`;
    if (await this.page.locator(row).getAttribute('open') == null) await this.tap(row + ' summary');
    await this.act('fail-after', id);
  }
  /* Zählt die hellen Bildpunkte eines Elements, so wie es gerade wirklich auf dem Bildschirm steht. */
  async light(sel) {
    const {x, y, width, height} = await this.page.locator(sel).first().boundingBox(), cdp = await this.ctx.newCDPSession(this.page);
    const {data} = await cdp.send('Page.captureScreenshot', {format: 'png', clip: {x, y, width, height, scale: 1}});
    return this.page.evaluate(async png => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
      pen.drawImage(image, 0, 0);
      return pen.getImageData(0, 0, image.width, image.height).data.filter((v, i) => i % 4 === 0 && v > 160).length;
    }, data);
  }
  async background() { await this.page.evaluate(() => window.__visible(false)); }
  async foreground() { await this.page.evaluate(() => window.__visible(true)); await this.wait(50); }
  /* Eine neue Version erscheint, während die Seite offen ist. Die Uhr bleibt dabei stehen. */
  async update() { await Promise.all([this.page.waitForEvent('domcontentloaded'), this.page.evaluate(() => window.__update())]); }
  tones() { return this.page.evaluate(() => window.__tones.length / 3); }
  locks() { return this.page.evaluate(() => window.__locks); }
  close() { return this.ctx.close(); }
}

/* ---------- Ausgangsdaten ---------- */
const PLAN = {
  upper: ['incline', 'lat', 'ohp', 'lateral', 'pec', 'triceps', 'dbcurl', 'reverse'],
  lower: ['legpress', 'backext', 'legext', 'legcurl', 'row', 'calf', 'abs']
};
const BASE = {
  incline: [3, 6, 10, 150, 2.5], lat: [3, 8, 12, 150, 2.5], ohp: [2, 6, 10, 150, 2.5], lateral: [3, 10, 15, 90, 1],
  pec: [2, 10, 15, 90, 2.5], triceps: [2, 10, 15, 90, 2.5], curl: [2, 10, 15, 90, 2.5], reverse: [2, 10, 15, 90, 2.5],
  legpress: [3, 8, 12, 150, 5], rdl: [3, 6, 10, 150, 2.5], legext: [3, 10, 15, 90, 2.5], legcurl: [4, 10, 15, 90, 2.5],
  backext: [3, 10, 15, 90, 2.5], dbcurl: [2, 10, 15, 90, 1], row: [3, 8, 12, 150, 2.5], calf: [4, 8, 15, 90, 2.5], abs: [3, 10, 15, 90, 2.5]
};
/* Zustand, wie ihn die App selbst speichert. Alle Übungen mit 50 kg, ausser es steht etwas anderes in "ex". */
function state({ex = {}, w = 50, u = MONDAY - 86400000, ...rest} = {}) {
  const S = {ex: {}, ptr: {v: 0, u}, active: {v: null, u}, mode: {v: 'range', u}, sound: {v: true, u}, undo: {v: null, u}, memo: {}};
  for (const id in BASE) {
    const [sets, min, max, restSec, step] = BASE[id];
    S.ex[id] = {w, reps: min, sets, min, max, step, rest: restSec, fails: 0, deload: null, u, ...ex[id]};
  }
  return Object.assign(S, rest);
}
const local = (S, logs = {}) => ({S, logs});
/* Gespeichertes Training in Kurzform: session(zeit, 'upper', {lat: [[8, 45], [8, 45]]}) */
function session(t, type, ex) {
  return {id: 's' + t.toString(36), t, e: t + 3600000, type, u: t + 3600000,
    ex: Object.entries(ex).map(([id, sets]) => ({id, sets: sets.map(([r, w]) => ({r, ok: true, w, goal: r})), res: 'rep', next: {w: sets[0][1], reps: sets[0][0] + 1}, fails: 0, deload: null}))};
}
function months(...list) {
  const out = {};
  for (const s of list) { const m = new Date(s.t).toISOString().slice(0, 7); (out[m] = out[m] || {})[s.id] = s; }
  return out;
}

/* Wartet in echter Zeit, bis eine Bedingung stimmt (für Meldungen zwischen Tabs). */
async function until(fn, ms = 2000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn()) return true; await new Promise(r => setTimeout(r, 25)); }
  return false;
}
module.exports = {until, Cloud, Device, shutdown, state, local, session, months, PLAN, MONDAY, KEY};
