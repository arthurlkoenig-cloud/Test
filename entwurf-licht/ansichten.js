/* ---------- Licht: eine Röhre pro Satz ---------- */
/* Wie hoch ein Satz leuchtet: 1 = geschafft, darunter der Anteil der verlangten Wiederholungen, 0 = dunkel. */
const glow = s => !s ? 0 : s.ok ? 1 : s.r && s.goal ? Math.max(.15, Math.min(.9, s.r / s.goal)) : 0;
const light = s => ({h:glow(s), bad:!!s && !s.ok});
/* Geplante Sätze eines Trainings, Übung für Übung. of(id) liefert die gemachten. */
const lights = (type, of) => PLAN[type].map(id => {
  const sets = of(id) || [];
  return Array.from({length:Math.max(S.ex[id].sets, sets.length)}, (_, i) => light(sets[i]));
});
const tube = x => `<i class="${x.h ? 'an' : ''}${x.bad ? ' rot' : ''}" style="--h:${Math.round(x.h * 100)}%"></i>`;
const strokes = (type, groups) => `<span class="strich ${type}" aria-hidden="true">${groups.map(g => `<span>${g.map(tube).join('')}</span>`).join('')}</span>`;

/* Grosse Lichtwand auf der Startseite und nach dem Training. Alle Masse in ganzen Gerätepixeln,
   sonst wirkt das feine Muster fleckig. */
let wall = null, wallLit = 0, wallSize = '';
function paintWall(again) {
  const el = $('#wand');
  if (!el || !wall) return;
  const px = window.devicePixelRatio || 1, W = Math.floor(el.clientWidth * px), H = Math.floor(el.clientHeight * px), size = W + 'x' + H;
  if (W < 40 || H < 40 || (again && size === wallSize)) return;
  wallSize = size;
  const n = wall.reduce((k, g) => k + g.sets.length, 0), gaps = Math.max(1, wall.length - 1);
  /* Wenige Sätze bleiben nah beisammen statt sich über die ganze Breite zu verteilen. */
  const pitch = Math.max(2, Math.floor(Math.min((W - gaps * 8 * px) / n, 20 * px))), w = Math.max(1, Math.round(Math.min(pitch * .56, 12 * px)));
  const gap = Math.floor(Math.min((W - n * pitch + wall.length * (pitch - w)) / gaps, wall[0].next == null ? 28 * px : W));
  const floor = Math.round(Math.min(34 * px, H * .17)), h = H - floor;
  let x = 0, off = '', on = '', lit = 0;
  const halos = [];
  const names = document.querySelectorAll('.namen span');
  wall.forEach((g, i) => {
    const from = x;
    let end = x;
    if (names[i]) names[i].style.left = Math.min(x / px, el.clientWidth - names[i].offsetWidth) + 'px';
    for (const s of g.sets) {
      const top = Math.round(h * (1 - s.h)), kind = s.bad ? 'rot' : g.type;
      if (s.h < 1) off += `<rect class="${g.next ? 'dran ' + g.type : 'aus'}" x="${x}" y="0" width="${w}" height="${h}" rx="${w / 2}"/>`;
      if (s.h) {
        on += `<rect x="${x}" y="${top}" width="${w}" height="${h - top}" rx="${w / 2}" fill="url(#an-${kind})"/><rect x="${x}" y="${h + 2 * px}" width="${w}" height="${floor - 2 * px}" rx="${w / 2}" fill="url(#boden-${kind})"/>`;
        end = x + w; lit++;
      }
      x += pitch;
    }
    const near = halos[halos.length - 1];
    if (end > from) near && near.type === g.type ? near.end = end : halos.push({type:g.type, from, end});
    x += gap - (pitch - w);
  });
  const halo = halos.map(o => `<ellipse cx="${(o.from + o.end) / 2}" cy="${h * .52}" rx="${(o.end - o.from) / 2 + 58 * px}" ry="${h * .72}" fill="url(#hof-${o.type})"/>`).join('');
  const defs = [['upper', '#d5e4ff', '#3d83ff'], ['lower', '#ffe0b0', '#ff962b'], ['rot', '#ffb9b2', '#ff4a3a']].map(([k, core, hof]) =>
    `<linearGradient id="an-${k}" x2="0" y2="1"><stop stop-color="${core}"/><stop offset=".48" stop-color="${k === 'rot' ? '#ffe4e1' : '#fff'}"/><stop offset="1" stop-color="${core}"/></linearGradient>
     <linearGradient id="boden-${k}" x2="0" y2="1"><stop stop-color="${core}" stop-opacity=".34"/><stop offset="1" stop-color="${hof}" stop-opacity="0"/></linearGradient>
     <radialGradient id="hof-${k}"><stop stop-color="${hof}" stop-opacity=".5"/><stop offset=".55" stop-color="${hof}" stop-opacity=".16"/><stop offset="1" stop-color="${hof}" stop-opacity="0"/></radialGradient>`).join('');
  const box = `viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"`;
  el.innerHTML = `<svg ${box}>${off}</svg><svg class="leucht" ${box}><defs>${defs}</defs>${halo}${on}</svg>`;
  el.classList.toggle('zuendet', !again && lit > wallLit);
  wallLit = lit;
}

/* ---------- Anzeigen ---------- */
const icon = path => `<svg class="zeichen" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const ICON = {
  back:icon('M14.5 5.5 8 12l6.5 6.5'), down:icon('m6.5 9.5 5.5 5.5 5.5-5.5'), minus:icon('M5.5 12h13'), plus:icon('M5.5 12h13M12 5.5v13'),
  video:icon('M6 5.5v13L17 12z'), note:icon('M5 19h14M7 15l1-3.5 8-8 2.5 2.5-8 8z'), later:icon('M5 6.5 13 12l-8 5.5zM18 6v12')
};
function tabs() {
  const t = (v, label) => `<button data-a="tab" data-v="${v}"${view === v ? ' aria-current="page"' : ''}>${label}</button>`;
  return `<nav class="tabs" aria-label="Bereiche">${t('home', 'Training')}${t('stats', 'Übersicht')}${t('plan', 'Plan')}</nav>`;
}
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const setTotal = s => s.ex.reduce((n, e) => n + e.sets.length, 0);
const minutes = s => Math.max(1, Math.round((s.e - s.t) / 60000) || 1);
const repsText = sets => sets.map(s => s.r == null ? '✕' : s.r).join(', ');
const weightText = sets => [...new Set(sets.map(s => s.w))].map(kg).join(' / ') + ' kg';
const head = title => `<header class="top"><h1>${title}</h1>${syncTag(false)}</header>`;

function vHome() {
  const sessions = allSessions(), week = thisWeek(), a = S.active.v, turn = ROT[planPos()];
  const type = a ? a.type : (pick || turn);
  let p = planPos(), names = '';
  wall = [];
  for (let i = 0; i < 5; i++) {
    const s = week[i], next = i === week.length, planned = s ? null : ROT[p++ % 5], t = s ? s.type : next && a ? a.type : planned;
    const sets = lights(t, id => s ? (s.ex.find(e => e.id === id) || {}).sets : next && a && a.data[id] && a.data[id].sets).flat();
    if (s) for (const e of s.ex) if (!PLAN[t].includes(e.id)) sets.push(...e.sets.map(light));
    wall.push({type:t, sets, next});
    names += `<span role="img" class="plate${s ? ' done ' + t : next ? ' next' : ''}" aria-label="${DAY[t]} ${s ? 'erledigt' : 'offen'}">${DAY[t]}</span>`;
  }
  const size = `${PLAN[type].length} Übungen, ${PLAN[type].reduce((n, id) => n + S.ex[id].sets, 0)} Sätze`;
  const title = a
    ? `<div class="wahl lauf"><span>${DAY[a.type]} läuft</span></div>
       <p class="muted">Begonnen ${fmtDate(a.start)}, ${doneSets(a)} von ${allSets(a)} Sätzen.</p>
       <div class="taten"><button data-a="save-open">Speichern</button><button data-a="discard">Verwerfen</button></div>`
    : `<div class="wahl" role="group" aria-label="Training wählen">${['upper', 'lower'].map(t => `<button data-a="pick" data-v="${t}" aria-pressed="${t === type}">${DAY[t]}</button>`).join('')}</div>
       <p class="muted">${type === turn ? `${DAY[type]} ist dran: ${size}.` : `${size}. Dran wäre ${DAY[turn]}.`}</p>`;
  const rows = PLAN[type].map(id => {
    const c = S.ex[id];
    let tag = '';
    if (c.deload != null) tag = '<span class="tag warn">3× nicht geschafft</span>';
    else if (c.fails) tag = `<span class="tag warn">${c.fails}× nicht geschafft</span>`;
    return `<li><div>${DEF[id].n}${tag}</div><div class="num">${c.w == null ? '<span class="tag">Gewicht offen</span>' : kg(c.w) + ' kg'}<span class="tag">${c.sets} × ${c.reps}</span></div></li>`;
  }).join('');
  return head('Satz für Satz') + `<main id="main" data-view="home">
    <div class="erste">
      <div>${title}</div>
      <div class="wand" id="wand" role="img" aria-label="Diese Woche: jeder Strich ist ein Satz"></div>
      <div class="namen">${names}</div>
      <div class="stats">
        <div class="stat"><b>${week.length}/5</b><span>diese Woche</span></div>
        <div class="stat"><b>${streak(sessions, Date.now())}</b><span>Wochen-Streak</span></div>
        <div class="stat"><b>${sessions.length}</b><span>${sessions.length === 1 ? 'Training' : 'Trainings'}</span></div>
      </div>
    </div>
    <h3>Übungen</h3>
    <ul class="list">${rows}</ul>
  </main>
  <div class="dock">${a
    ? `${restOn(a) ? '<p id="restHome"></p>' : ''}<button class="primary" data-a="resume">Weitermachen</button>`
    : `<button class="primary" data-a="start" data-v="${type}"${waiting ? ' disabled' : ''}>${waiting ? 'Lade deine Daten…' : DAY[type] + ' starten'}</button>`}
  </div>` + tabs();
}

function lastEntry(id) {
  const all = allSessions();
  for (let i = all.length - 1; i >= 0; i--) {
    const e = all[i].ex.find(x => x.id === id);
    if (e) return {t:all[i].t, sets:e.sets};
  }
  return null;
}

/* Zahlenfeld mit grossen Knöpfen. Gedrückt halten zählt weiter. */
function stepper(id, text, step, unit) {
  const button = (dir, sign, word) => `<button data-a="bump" data-t="${id}" data-d="${dir * step}" aria-label="${kg(step)} ${unit} ${word}">${sign}</button>`;
  return `<div class="stepper">
    <input id="${id}" data-max="${unit === 'kg' ? LIMITS.w[1] : LIMITS.reps[1]}" inputmode="${unit === 'kg' ? 'decimal' : 'numeric'}" enterkeyhint="done" autocomplete="off" aria-label="${unit === 'kg' ? 'Gewicht in kg' : 'Wiederholungen'}" placeholder="${unit}" value="${esc(text)}">
    ${button(-1, ICON.minus, 'weniger')}${button(1, ICON.plus, 'mehr')}</div>`;
}

/* Eine Übung in der Reihe: die aktuelle mit grossen Feldern (antippen = korrigieren), die anderen als schmale Röhren. */
let litSeen = null, stripCur = null;
function stripGroup(a, id, i) {
  const c = S.ex[id], d = a.data[id] || {sets:[], failed:false}, n = Math.max(c.sets, d.sets.length);
  const cells = Array.from({length:n}, (_, k) => {
    const s = d.sets[k], x = light(s), key = `${a.id}:${id}:${k}`, fresh = s && litSeen && !litSeen.has(key) ? ' neu' : '';
    if (s && litSeen) litSeen.add(key);
    if (i !== a.cur) return tube(x).replace('class="', `class="${fresh ? 'neu ' : ''}`);
    if (!s) return `<div role="img" class="set${k === d.sets.length ? ' now' : ''}" aria-label="Satz ${k + 1} offen"><b>${c.w == null ? '' : c.reps}</b></div>`;
    return `<button class="set ${s.ok ? 'ok' : 'no rot'}${x.h > .3 ? ' hell' : ''}${fresh}" style="--h:${Math.round(x.h * 100)}%" data-a="fix" data-v="${k}" aria-label="Satz ${k + 1}: ${s.ok ? 'geschafft' : 'nicht geschafft'}${s.r == null ? '' : `, ${many(s.r, 'Wiederholung', 'Wiederholungen')}`}. Ändern"><b>${s.r == null ? '✕' : s.r}</b></button>`;
  }).join('');
  const cls = `grp${d.failed ? ' rot' : ''}`;
  return i === a.cur ? `<div class="${cls} cur" style="--n:${n}">${cells}</div>`
    : `<button class="${cls} chip" style="--n:${n}" data-a="jump" data-v="${i}"><span class="vh">${DEF[id].s}, ${d.sets.length} von ${c.sets} Sätzen</span>${cells}</button>`;
}

/* Hinweis, falls der Bildschirm nicht wach bleiben darf. */
const wakeHint = () => `<p class="small" id="wake"${wake === 'no' ? '' : ' hidden'}>Der Bildschirm kann hier ausgehen. Stell die automatische Sperre länger ein.</p>`;

function vTrain() {
  const a = S.active.v, o = order(a), id = o[a.cur], c = S.ex[id], def = DEF[id];
  const d = a.data[id] || {sets:[], failed:false};
  const done = isDone(a, id), open = nextOpen(a), resting = restOn(a);
  const strip = o.map((x, i) => stripGroup(a, x, i)).join('');

  let deload = '';
  if (c.deload != null && c.deload < c.w && !done) deload = `<div class="card alert"><p>${c.fails}× nicht geschafft.<b>Lieber ${kg(c.deload)} kg nehmen?</b></p>
    <button class="secondary" data-a="deload-yes" data-v="${id}">Ja</button><button class="secondary" data-a="deload-no" data-v="${id}">Nein</button></div>`;
  let warm = '';
  if (c.w >= 4 * c.step && c.rest >= 150 && !d.sets.length) {
    const r = f => kg(Math.round(c.w * f / c.step) * c.step);
    warm = `<p class="small">Aufwärmen ohne Zählen: <span class="nb">8 × ${r(0.5)} kg</span>, dann <span class="nb">4 × ${r(0.75)} kg</span></p>`;
  }
  const jump = c.w != null && jumpAt(c) > topReps(c)
    ? `<p class="small">Der Sprung auf ${kg(c.w + c.step)} kg ist gross: Das Gewicht geht erst ab ${jumpAt(c)} Wiederholungen hoch.</p>` : '';
  const memo = memoOf(id);
  const can = !done && c.w != null && open !== -1;
  const undo = a.acts.length ? '<button class="ghost" data-a="undo">Rückgängig</button>' : '';

  const w = kg(c.w), reps = adj != null ? adj : c.reps, last = lastEntry(id);
  const lastLine = last ? `<span class="letzte">Letztes Mal ${weightText(last.sets)} mit ${repsText(last.sets)}</span>` : '<span class="letzte"></span>';
  const big = `<div class="gross"><button${can ? '' : ' class="fertig"'} data-a="weight" data-v="${id}"${w.length > 4 ? ' data-lang' : ''} aria-label="Gewicht ${w} kg ändern"><span>${w}</span><span class="einheit">kg</span></button>${resting ? '<div class="zeit" role="timer"><span id="restTime"></span></div>' : ''}</div>`;
  const info = (text) => `<div class="info">${text}${resting ? `<div class="zeile regler"><button data-a="rest" data-v="-15" aria-label="15 Sekunden kürzer">−15 s</button><button data-a="rest" data-v="15" aria-label="15 Sekunden länger">+15 s</button><button data-a="rest-skip">Pause beenden</button></div>
      <span class="vorbei">Pause vorbei</span>` : ''}</div>`;
  /* Der Text liegt doppelt: hell auf der leeren Röhre, dunkel auf dem geladenen Teil. */
  const main = (attrs, text) => `<button class="primary" ${attrs}><span>${text}</span><span class="voll" aria-hidden="true">${text}</span></button>`;
  let dock;
  if (open === -1) {
    dock = big + info(`<span class="letzte">Alle Sätze gemacht</span>`) + main('data-a="finish"', 'Training speichern') + `<div class="zeile"><span></span>${undo}</div>`;
  } else if (done) {
    dock = big + info(`<span class="letzte">Alle ${c.sets} Sätze gemacht</span>`) + main(`data-a="jump" data-v="${open}"`, `Weiter: ${DEF[o[open]].s}`)
      + `<div class="zeile">${missed(d) ? '<span></span>' : `<button class="ghost" data-a="mark-fail">${d.failed ? 'Doch geschafft' : 'Doch nicht geschafft'}</button>`}${undo}</div>`;
  } else if (c.w == null) {
    dock = (resting ? `<div class="gross"><div class="zeit" role="timer"><span id="restTime"></span></div></div>${info('')}` : '')
      + `<p class="frage">Erstes Mal: Mit welchem Gewicht startest du?</p>
         <p class="small">Ziel sind ${c.sets} × ${c.reps}. Nimm so viel, dass nach jedem Satz noch 2 bis 3 Wiederholungen möglich wären.</p>`
      + stepper('startW', drafts[id] || '', c.step, 'kg') + `<button class="primary" data-a="start-weight" data-v="${id}">Gewicht speichern</button>
      <div class="zeile"><button class="ghost" data-a="later">Später machen</button>${undo}</div>`;
  } else {
    dock = big + info(lastLine) + `<div class="stepper"><div class="val" aria-live="polite"><button class="vorsatz" data-a="weight" data-v="${id}" aria-label="Gewicht ${w} kg ändern">${w} kg</button><span class="mal">×</span>${reps}<small>${reps === c.reps ? 'Wdh.' : `Wdh., Ziel ${c.reps}`}</small></div>
        <button data-a="reps" data-v="-1" aria-label="Eine Wiederholung weniger">${ICON.minus}</button>
        <button data-a="reps" data-v="1" aria-label="Eine Wiederholung mehr">${ICON.plus}</button></div>`
      + main('data-a="done"', 'Satz gemacht') + `<div class="zeile"><button class="ghost" data-a="fail">Nicht geschafft</button>${undo}</div>`;
  }
  return `<header class="top drei"><button class="zurueck" data-a="tab" data-v="home" aria-label="Zur Startseite">${ICON.back}</button>
      <h1><button data-a="alle" aria-label="${DAY[a.type]}, Übung ${a.cur + 1} von ${o.length}. Alle anzeigen">${DAY[a.type]} <span>${a.cur + 1} von ${o.length}</span>${ICON.down}</button></h1>
      <button class="ghost" data-a="end">Beenden</button></header>
    <main id="main" data-view="train">
      <div class="reihe" id="chips">${strip}</div>
      <div class="titel"><h2 class="exname">${def.n}</h2>${def.note ? `<p class="small">${def.note}</p>` : ''}
        ${memo ? `<button class="memo" data-a="memo" data-v="${id}"><span>${esc(memo)}</span></button>` : ''}
        <div class="taten"><a class="video" href="${videoUrl(id)}" target="_blank" rel="noopener">${ICON.video}Video</a>
          ${memo ? '' : `<button class="memo empty" data-a="memo" data-v="${id}">${ICON.note}Notiz</button>`}
          ${can ? `<button data-a="later">${ICON.later}Später machen</button>` : ''}</div></div>
      ${warm}${jump}
      ${wakeHint()}
      <p class="small">${syncTag(true)}</p>
    </main>
    <div class="dock">${deload}<div class="zahl"${resting ? ' id="rest"' : ''}>${dock}</div></div>`;
}

/* [Art, Kurztext, neues Ziel] */
function resultText(e) {
  const next = `${kg(e.next.w)} kg × ${e.next.reps}`;
  if (e.res === 'weight') return ['up', 'Gewicht hoch', next];
  if (e.res === 'rep') return ['up', '+1 Wiederholung', next];
  if (e.res === 'partial') return ['', 'Nicht alle Sätze, bleibt', next];
  return ['warn', e.deload != null ? `Bleibt. 3× nicht geschafft, Vorschlag ${kg(e.deload)} kg` : 'Bleibt', next];
}
function vSummary() {
  const rec = allSessions().find(s => s.id === summaryId);
  if (!rec) { view = 'home'; return vHome(); }
  const u = S.undo.v && S.undo.v.sid === rec.id ? S.undo.v : null;
  /* Alle Sätze geschafft: Dann lässt sich die Wertung hier umstellen. */
  const passed = id => { const d = u && u.ex[id] && u.active.data[id]; return !!d && outcome(Object.assign({}, d, {failed:false}), u.ex[id]) === 'success'; };
  wall = rec.ex.map(e => ({type:rec.type, sets:e.sets.map(light)}));
  return head(`${DAY[rec.type]} gespeichert`) + `<main id="main" data-view="summary">
      <div><div class="wahl lauf"><span>${many(setTotal(rec), 'Satz', 'Sätze')}</span></div>
        <p class="muted">in ${many(minutes(rec), 'Minute', 'Minuten')}</p></div>
      <div class="wand klein" id="wand" role="img" aria-label="Jeder Strich ist ein gemachter Satz"></div>
      <h3>Beim nächsten Mal</h3>
      <div>${rec.ex.map(e => {
        const [cls, text, next] = resultText(e), key = 'r' + rec.id + e.id;
        const line = `<span>${nameOf(e.id)}<span class="tag ${cls}">${text}</span></span><span class="num">${next}</span>`;
        if (!passed(e.id)) return `<ul class="list weiter"><li>${line}</li></ul>`;
        return `<details class="weiter" data-ex="${esc(key)}"${openEx.has(key) ? ' open' : ''}><summary>${line}</summary>
          <button class="mini" data-a="fail-after" data-v="${esc(e.id)}">${e.res === 'fail' ? 'Doch geschafft' : 'Nicht geschafft, Gewicht soll bleiben'}</button></details>`;
      }).join('')}</div>
    </main>
    <div class="dock"><button class="primary" data-a="summary-ok">Fertig</button>
      ${u ? '<button class="ghost" data-a="reopen">Vertippt? Zurück ins Training</button>' : ''}</div>`;
}

function points(id) {
  const out = [];
  for (const s of allSessions()) {
    const e = s.ex.find(x => x.id === id);
    if (e && e.sets.length) out.push({t:s.t, w:Math.max(...e.sets.map(x => x.w)), sets:e.sets});
  }
  return out;
}
const W = 350, H = 178, PL = 34, PR = 8, PT = 12, PB = 26;
let plot = [];
function chart(pts) {
  let lo = Math.min(...pts.map(p => p.w)), hi = Math.max(...pts.map(p => p.w));
  const raw = Math.max(hi - lo, 5) / 3;
  const tickSize = [2.5, 5, 10, 20, 25, 50, 100].find(v => v >= raw) || 200;
  lo = Math.max(0, Math.floor((lo - tickSize / 2) / tickSize) * tickSize);
  hi = Math.ceil((hi + tickSize / 2) / tickSize) * tickSize;
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const x = t => t1 === t0 ? (PL + W - PR) / 2 : PL + 6 + (t - t0) / (t1 - t0) * (W - PL - PR - 12);
  const y = w => PT + (hi - w) / (hi - lo) * (H - PT - PB);
  plot = pts.map(p => ({x:x(p.t), y:y(p.w), p}));
  let grid = '';
  for (let v = lo; v <= hi + 1e-9; v += tickSize) grid += `<line x1="${PL}" x2="${W - PR}" y1="${y(v)}" y2="${y(v)}" stroke="var(--linie)" stroke-width="1"/><text x="0" y="${y(v) + 4}">${kg(v)}</text>`;
  const short = t => new Date(t).toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit'});
  const xl = t1 === t0 ? `<text x="${x(t0)}" y="${H - 6}" text-anchor="middle">${short(t0)}</text>`
    : `<text x="${PL}" y="${H - 6}">${short(t0)}</text><text x="${W - PR}" y="${H - 6}" text-anchor="end">${short(t1)}</text>`;
  const last = plot[plot.length - 1], line = plot.map(q => q.x + ',' + q.y).join(' ');
  return `<svg class="chart" id="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gewichtsverlauf in kg">
    <defs><linearGradient id="flaeche" x2="0" y2="1"><stop stop-color="var(--hof)" stop-opacity=".34"/><stop offset="1" stop-color="var(--hof)" stop-opacity="0"/></linearGradient></defs>${grid}${xl}
    ${plot.length > 1 ? `<polygon points="${plot[0].x},${H - PB} ${line} ${last.x},${H - PB}" fill="url(#flaeche)"/>` : ''}
    <line id="cross" x1="${last.x}" x2="${last.x}" y1="${PT}" y2="${H - PB}" stroke="var(--ink-3)" stroke-width="1" visibility="hidden"/>
    <polyline points="${line}" fill="none" stroke="var(--hof)" stroke-opacity=".28" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${line}" fill="none" stroke="var(--licht)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <circle id="focus" cx="${last.x}" cy="${last.y}" r="5" fill="#fff" stroke="#000" stroke-width="2.5"/></svg>`;
}
function readPoint(e) {
  const svg = $('#chart');
  if (!svg || !plot.length) return;
  const box = svg.getBoundingClientRect(), px = (e.clientX - box.left) / box.width * W;
  const q = plot.reduce((a, b) => Math.abs(b.x - px) < Math.abs(a.x - px) ? b : a);
  $('#cross').setAttribute('x1', q.x); $('#cross').setAttribute('x2', q.x); $('#cross').setAttribute('visibility', 'visible');
  $('#focus').setAttribute('cx', q.x); $('#focus').setAttribute('cy', q.y);
  $('#readout').innerHTML = `<b>${kg(q.p.w)}<small>kg</small></b>${fmtDate(q.p.t)}: ${repsText(q.p.sets)} Wdh.`;
}

function vStats() {
  const sessions = allSessions();
  const pts = points(chartEx);
  let graph = '<p class="muted">Nach deinem ersten Training mit dieser Übung erscheint hier der Verlauf.</p>';
  if (pts.length) {
    const first = pts[0], last = pts[pts.length - 1], diff = round(last.w - first.w);
    graph = `<p class="readout" id="readout"><b>${kg(last.w)}<small>kg</small></b>${pts.length < 2 ? fmtDate(last.t) : diff === 0 ? 'unverändert seit ' + fmtDate(first.t) : (diff > 0 ? '+' : '−') + kg(Math.abs(diff)) + ' kg seit ' + fmtDate(first.t)}</p>${chart(pts)}
      <ul class="list">${pts.slice(-5).reverse().map(p => `<li><div>${fmtDate(p.t)}</div><div class="num">${kg(p.w)} kg<span class="tag">${repsText(p.sets)} Wdh.</span></div></li>`).join('')}</ul>`;
  }
  const opts = ['upper', 'lower'].map(t => `<optgroup label="${DAY[t]}">${PLAN[t].map(id => `<option value="${id}"${id === chartEx ? ' selected' : ''}>${DEF[id].n}</option>`).join('')}</optgroup>`).join('');
  const hist = sessions.slice(-histMax).reverse().map(s => `<details class="past" data-ex="${esc(s.id)}"${openEx.has(s.id) ? ' open' : ''}>
      <summary><span>${DAY[s.type]}<span class="tag">${fmtDate(s.t)}, ${minutes(s)} Min.</span></span>${strokes(s.type, s.ex.map(e => e.sets.map(light)))}<span class="vh">${many(setTotal(s), 'Satz', 'Sätze')}</span></summary>
      <ul class="list">${s.ex.map(e => `<li><div>${nameOf(e.id)}</div><div class="num">${weightText(e.sets)}<span class="tag">${repsText(e.sets)} Wdh.</span></div></li>`).join('')}</ul>
      <button class="ghost" data-a="delete" data-v="${esc(s.id)}">Training löschen</button></details>`).join('');
  return head('Übersicht') + `<main id="main" data-view="stats">
    <div class="verlauf"><div class="wahlfeld"><select id="exsel" aria-label="Übung wählen">${opts}</select>${ICON.down}</div>${graph}</div>
    <h3>Letzte Trainings</h3>
    <div class="stats">
      <div class="stat"><b>${sessions.length}</b><span>${sessions.length === 1 ? 'Training' : 'Trainings'}</span></div>
      <div class="stat"><b>${streak(sessions, Date.now())}</b><span>Wochen-Streak</span></div>
      <div class="stat"><b>${thisWeek().length}/5</b><span>diese Woche</span></div>
    </div>
    <p class="small">Eine Woche zählt für den Streak ab 5 Trainings, Montag bis Sonntag.</p>
    <div>${hist || '<p class="muted">Noch keine Trainings gespeichert.</p>'}</div>
    ${sessions.length > histMax ? '<button class="secondary" data-a="older">Ältere anzeigen</button>' : ''}
  </main>` + tabs();
}

function vPlan() {
  const field = (id, f, label, val) => `<label>${label}<input id="f-${id}-${f}" data-f="${f}" data-id="${id}" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${inputText(val)}"></label>`;
  const group = t => `<div class="gruppe"><h3>${DAY[t]}</h3>` + PLAN[t].map(id => {
    const c = S.ex[id];
    return `<details data-ex="${id}"${openEx.has(id) ? ' open' : ''}><summary><span>${DEF[id].n}</span><em>${c.sets} × ${c.min}–${topReps(c)}</em></summary>
      <div class="fields"><label class="wide">Notiz (Sitzhöhe, Griff …)<input id="f-${id}-memo" data-f="memo" data-id="${id}" maxlength="200" enterkeyhint="done" autocomplete="off" value="${esc(memoOf(id))}"></label>
      ${field(id, 'w', 'Gewicht (kg)', c.w)}${field(id, 'reps', 'Wdh. nächstes Mal', c.reps)}
      ${field(id, 'sets', 'Sätze', c.sets)}${field(id, 'step', 'Gewichtsstufe (kg)', c.step)}
      ${field(id, 'min', 'Start-Wdh.', c.min)}${field(id, 'max', 'Obere Zahl', c.max)}
      ${field(id, 'rest', 'Pause (Sekunden)', c.rest)}
      <a class="video wide" href="${videoUrl(id)}" target="_blank" rel="noopener">Video zur Ausführung ansehen</a></div></details>`;
  }).join('') + '</div>';
  const mode = (v, label) => `<button data-a="mode" data-v="${v}" aria-pressed="${S.mode.v === v}">${label}</button>`;
  return head('Plan') + `<main id="main" data-view="plan">
    ${group('upper')}${group('lower')}
    <h3>Gewicht erhöhen</h3>
    <div class="seg">${mode('range', 'Bei der oberen Zahl')}${mode('plus2', 'Schon bei Start&nbsp;+&nbsp;2')}</div>
    <p class="small">${S.mode.v === 'range' ? 'Latzug: 8, 9, 10, 11, 12 Wiederholungen, danach mehr Gewicht und wieder 8.' : 'Latzug: 8, 9, 10 Wiederholungen, danach mehr Gewicht und wieder 8.'}</p>
    <details data-ex="regeln"${openEx.has('regeln') ? ' open' : ''}><summary><span>So rechnet die App</span></summary>
      <ul class="rules">
        <li>Zählt als geschafft: jeder Satz mit mindestens den verlangten Wiederholungen. Mehr Wiederholungen zählen mit.</li>
        <li>Nicht geschafft: Gewicht und Wiederholungen bleiben. Nach 3× kommt ein leichterer Vorschlag.</li>
        <li>Mitten in der Übung leichter: gilt nur für heute.</li>
        <li>Ist das nächste Gewicht mehr als 10 % schwerer, sammelst du zuerst mehr Wiederholungen.</li>
        <li>Jede Woche beginnt mit Upper. Eine Woche mit 5 Trainings zählt für den Streak.</li>
      </ul></details>
    <h3>Ton am Pausenende</h3>
    <div class="row"><button class="secondary" data-a="sound" aria-pressed="${S.sound.v}">Ton ist ${S.sound.v ? 'an' : 'aus'}</button><button class="secondary" data-a="beep">Ton testen</button></div>
    <p class="small">Nichts zu hören? Beim iPhone den Stummschalter prüfen. Bei gesperrtem Handy oder in einer anderen App kommt kein Ton.</p>
    <h3>Sicherung</h3>
    <p class="small">Eine Kopie aller Trainings, Gewichte und Notizen, zum Aufbewahren oder für ein anderes Gerät.</p>
    <div class="row"><button class="secondary" data-a="backup">Sichern</button><button class="secondary" data-a="restore">Einlesen</button></div>
    <claude-share></claude-share>
  </main>` + tabs();
}

const VIEWS = {home:vHome, train:vTrain, summary:vSummary, stats:vStats, plan:vPlan};
function render() {
  const a = S.active.v;
  if (view === 'train' && !a) view = 'home';
  const app = $('#app'), old = $('#main'), y = old && old.dataset.view === view ? old.scrollTop : 0;
  let day = a ? a.type : (pick || ROT[planPos()]);
  if (view === 'stats') day = PLAN.lower.includes(chartEx) ? 'lower' : 'upper';
  if (view === 'summary') { const rec = allSessions().find(s => s.id === summaryId); if (rec) day = rec.type; }
  document.body.dataset.day = day;
  /* Beim ersten Zeichnen eines Trainings leuchten alle Sätze ohne Zündung. */
  const staged = view === 'train' && old && old.dataset.view === 'train';
  if (!staged) litSeen = view === 'train' ? new Set(order(a).flatMap(id => (a.data[id] ? a.data[id].sets : []).map((_, k) => `${a.id}:${id}:${k}`))) : null;
  app.innerHTML = VIEWS[view]();
  const m = $('#main'); if (m) m.scrollTop = y;
  if (view === 'train') { if (staged) slideStrip(stripCur, a.cur); stripCur = a.cur; }
  paintWall();
  /* Neue Pause: Das Licht im Hauptknopf fliesst sichtbar ab, bevor es sich wieder auflädt. */
  const end = view === 'train' && restOn(a) ? a.rest.end : 0, full = staged && end && end !== restSeen && $('#rest .voll');
  restSeen = end;
  if (full) { full.parentNode.classList.add('laedt'); full.getBoundingClientRect(); }
  paintRest();
}
let restSeen = 0;
/* Wechselt die Übung, gleitet die Reihe: Die neue geht auf, die alte zieht sich zusammen. */
function slideStrip(from, to) {
  const g = $('#chips').children;
  if (from === to || !g[from] || !g[to]) return;
  g[from].classList.add('cur'); g[to].classList.remove('cur');
  g[to].getBoundingClientRect();
  g[from].classList.remove('cur'); g[to].classList.add('cur');
}
new ResizeObserver(() => paintWall(true)).observe($('#app'));

