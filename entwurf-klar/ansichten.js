/* ---------- Striche: jeder ist ein Satz. Farbig heisst gemacht, rot nicht geschafft, grau noch offen. ---------- */
const strich = s => `<i${s ? ` class="an${s.ok ? '' : ' nein'}"` : ''}></i>`;
const striche = (sets, n) => `<span class="striche" aria-hidden="true">${Array.from({length:Math.max(n, sets.length)}, (_, k) => strich(sets[k])).join('')}</span>`;

/* ---------- Anzeigen ---------- */
const icon = (path, cls = '') => `<svg class="zeichen${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const ICON = {
  back:icon('M14.5 5.5 8 12l6.5 6.5'), down:icon('m7 9.75 5 5 5-5', ' auf'), auf:icon('m7 14.25 5-5 5 5', ' auf'), minus:icon('M6 12h12'), plus:icon('M6 12h12M12 6v12'), mehr:icon('M5.5 12h.01M12 12h.01M18.5 12h.01', ' punkte'),
  nein:icon('m7 7 10 10M17 7 7 17'), haken:icon('m4.5 12.75 5 5 10-11'),
  training:icon('M3 12h2M19 12h2M7 7v10M17 7v10M7 12h10'), verlauf:icon('M5 19v-6M12 19V5M19 19v-9'), plan:icon('M9.5 6H20M9.5 12H20M9.5 18H20M4.5 6h.01M4.5 12h.01M4.5 18h.01'),
  video:icon('M8 5.5v13l10.5-6.5z'), notiz:icon('m4.5 19.5 1-4L16 5l3 3L8.5 18.5z'), saetze:icon('m4 7.5 2 2L9.5 5.5M4 16.5l2 2 3.5-4M13.5 7.5H20M13.5 16.5H20'), spaeter:icon('M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4.25l2.75 1.75')
};
const taste = (attrs, text, cls = '') => `<button class="taste${cls}" ${attrs}>${text}</button>`;
/* data-t: Lädt sich der Hauptknopf in der Pause auf, liegt derselbe Text schwarz auf dem hellen Teil. */
const haupt = (attrs, text) => `<button class="primary" data-k="haupt" data-t="${text}" ${attrs}><span>${text}</span></button>`;
const fuss = (...teile) => `<div class="fuss">${teile.filter(Boolean).join('')}</div>`;
/* Der Daumen gleitet unter den Bereich, der offen ist. */
function tabs() {
  const alle = [['home', 'Training', ICON.training], ['stats', 'Übersicht', ICON.verlauf], ['plan', 'Plan', ICON.plan]];
  return `<nav class="tabs" aria-label="Bereiche" style="--i:${alle.findIndex(t => t[0] === view)}"><i class="daumen"></i>${alle.map(([v, label, sign]) => `<button data-a="tab" data-v="${v}"${view === v ? ' aria-current="page"' : ''}>${sign}${label}</button>`).join('')}</nav>`;
}
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const setTotal = s => s.ex.reduce((n, e) => n + e.sets.length, 0);
const minutes = s => Math.max(1, Math.round((s.e - s.t) / 60000) || 1);
const repsText = sets => sets.map(s => s.r == null ? '✕' : s.r).join(', ');
const weightText = sets => [...new Set(sets.map(s => s.w))].map(kg).join(' / ') + ' kg';
const head = title => `<header class="top"><h1>${title}</h1>${syncTag(false)}</header>`;

/* Die Übungen eines Tages: Name, ein Strich pro Satz, Gewicht. Läuft das Training, füllen sich die Striche. */
function heute(type) {
  const a = S.active.v;
  return `<ul class="heute" style="--n:${PLAN[type].length}" aria-label="Übungen">${PLAN[type].map(id => {
    const c = S.ex[id], sets = a && a.data[id] ? a.data[id].sets : [];
    return `<li><span>${DEF[id].n}</span>${striche(sets, c.sets)}<span class="vh">${sets.length ? `${sets.length} von ${c.sets} Sätzen gemacht` : many(c.sets, 'Satz', 'Sätze')}</span>${c.w == null ? '<b class="offen">offen</b>' : `<b>${kg(c.w)}<small> kg</small></b>`}</li>`;
  }).join('')}</ul>`;
}
/* Upper und Lower sind zwei Karten, die übereinanderliegen. Lower gleitet nach oben, wenn man es wählt, und wieder hinunter. */
function vHome() {
  const week = thisWeek(), a = S.active.v, type = a ? a.type : (pick || ROT[planPos()]), folge = streak(allSessions(), Date.now());
  let p = planPos(), days = '';
  for (let i = 0; i < 5; i++) {
    const s = week[i], next = i === week.length, planned = s ? null : ROT[p++ % 5];
    const t = s ? s.type : next && a ? a.type : planned;
    days += `<i role="img" class="${t}${s ? ' an' : next ? ' jetzt' : ''}" aria-label="${DAY[t]} ${s ? 'erledigt' : 'offen'}"></i>`;
  }
  const karte = t => `<section class="karte ${t}${t === type ? ' ja' : ''}" data-k="karte-${t}">
      <button data-a="pick" data-v="${t}" aria-pressed="${t === type}"><b>${DAY[t]}</b><small>${PLAN[t].length} Übungen</small>${ICON.auf}</button>
      <div class="drin"${t === type ? '' : ' inert'}>${heute(t)}</div></section>`;
  const laeuft = () => `<section class="karte ${type} ja" data-k="karte-${type}">
      <div class="laeuft"><h2>${DAY[type]} läuft</h2><p>${doneSets(a)} von ${allSets(a)} Sätzen gemacht${ymd(new Date(a.start)) === ymd(new Date(Date.now())) ? '' : ', seit ' + fmtDate(a.start)}</p></div>
      <div class="drin">${heute(type)}</div></section>`;
  return head('Satz für Satz') + `<main id="main" data-k="home" data-view="home">
    <div class="woche"><div class="striche">${days}</div><p class="small"><span>${week.length} von 5 diese Woche</span>${folge ? `<span>Streak: ${many(folge, 'Woche', 'Wochen')}</span>` : ''}</p></div>
    ${a ? `<div class="stapel eine" style="--n:${PLAN[type].length}">${laeuft()}</div>` : `<div class="stapel" role="group" aria-label="Training wählen">${karte('upper')}${karte('lower')}</div>`}
  </main>
  <div class="dock">${a
    ? `${restOn(a) ? '<p id="restHome" class="uhr"></p>' : ''}${haupt('data-a="resume"', 'Weitermachen')}${fuss(taste('data-a="save-open"', 'Speichern'), taste('data-a="discard"', 'Verwerfen'))}`
    : haupt(`data-a="start" data-v="${type}"${waiting ? ' disabled' : ''}`, waiting ? 'Lade deine Daten…' : DAY[type] + ' starten')}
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
  const button = (dir, sign, word) => taste(`data-a="bump" data-t="${id}" data-d="${dir * step}" aria-label="${kg(step)} ${unit} ${word}"`, sign);
  return `<div class="stepper">
    <input id="${id}" data-max="${unit === 'kg' ? LIMITS.w[1] : LIMITS.reps[1]}" inputmode="${unit === 'kg' ? 'decimal' : 'numeric'}" enterkeyhint="done" autocomplete="off" aria-label="${unit === 'kg' ? 'Gewicht in kg' : 'Wiederholungen'}" placeholder="${unit}" value="${esc(text)}">
    ${button(-1, ICON.minus, 'weniger')}${button(1, ICON.plus, 'mehr')}</div>`;
}

/* Oben im Training: alle Übungen in festen Spalten, darunter ein Strich pro Satz. Antippen wechselt die Übung, die helle Marke gleitet mit. */
const board = a => `<nav class="leiste" aria-label="Übungen" style="--s:${a.cur % 4};--z:${Math.floor(a.cur / 4)}"><i class="marke"></i>${order(a).map((id, i) => {
  const sets = a.data[id] ? a.data[id].sets : [], n = S.ex[id].sets;
  return `<button class="chip" data-a="jump" data-v="${i}"${i === a.cur ? ' aria-current="step"' : ''}><span>${DEF[id].s}</span>${striche(sets, n)}<span class="vh">${sets.length} von ${n} Sätzen</span></button>`;
}).join('')}</nav>`;

/* Dieselben Striche für die aktuelle Übung, gross: unter gemachten Sätzen stehen die Wiederholungen. Ab sechs Sätzen reicht der Platz nur noch für die Zahl. */
const saetze = (sets, c, id) => {
  const n = Math.max(c.sets, sets.length), kurz = n > 5;
  return `<ol class="saetze" data-k="saetze-${id}">${Array.from({length:n}, (_, k) => {
    const s = sets[k], text = !s ? (kurz ? '' : 'Satz ' + (k + 1)) : s.r == null ? ICON.nein + '<span class="vh">nicht geschafft</span>' : kurz ? s.r : s.r + ' Wdh.';
    return `<li${s || k === sets.length ? ` class="${s ? 'getan' : 'jetzt'}"` : ''}>${strich(s)}<span>${text}</span></li>`;
  }).join('')}</ol>`;
};

function vTrain() {
  const a = S.active.v, o = order(a), id = o[a.cur], c = S.ex[id], def = DEF[id], sets = a.data[id] ? a.data[id].sets : [];
  const done = isDone(a, id), open = nextOpen(a), resting = restOn(a), reps = adj != null ? adj : c.reps, w = kg(c.w), memo = memoOf(id);

  let hint = '';
  if (c.w >= 4 * c.step && c.rest >= 150 && !sets.length) {
    const r = f => kg(Math.round(c.w * f / c.step) * c.step);
    hint = `<p class="small">Aufwärmen: <span class="nb">8 × ${r(0.5)} kg</span>, <span class="nb">4 × ${r(0.75)} kg</span></p>`;
  }
  if (c.w != null && jumpAt(c) > topReps(c)) hint += `<p class="small">Der Sprung auf ${kg(c.w + c.step)} kg ist gross: Das Gewicht geht erst ab ${jumpAt(c)} Wiederholungen hoch.</p>`;

  /* Der Vorschlag steht an der Stelle der Satzstriche, bis er beantwortet ist. */
  const deload = c.deload != null && c.deload < c.w && !done ? `<div class="alert o"><p>${c.fails}× nicht geschafft. <b>Lieber ${kg(c.deload)} kg nehmen?</b></p>
    ${taste(`data-a="deload-yes" data-v="${id}"`, 'Ja')}${taste(`data-a="deload-no" data-v="${id}"`, 'Nein')}</div>` : '';

  /* Klassen: p nur in der Pause, o nur ausserhalb.
     Rechts steht immer „Rückgängig“, sobald es etwas zurückzunehmen gibt. So tauscht nie ein Knopf den Platz. */
  const foot = left => fuss(resting && taste('data-a="rest-skip"', 'Pause beenden', ' p'), left, a.acts.length && taste('data-a="undo"', 'Rückgängig'));
  let pult;
  if (!done && c.w == null) {
    pult = saetze(sets, c, id) + `<div class="eingabe"><p class="frage">Dein Startgewicht${resting ? '<span class="p">Pause <span id="restTime" class="uhr" role="timer"></span></span>' : ''}</p>
      <p class="small">Ziel sind ${c.sets} × ${c.reps}. Nimm so viel, dass nach jedem Satz noch 2 bis 3 Wiederholungen möglich wären.</p>
      ${stepper('startW', drafts[id] || '', c.step, 'kg')}</div>${haupt(`data-a="start-weight" data-v="${id}"`, 'Gewicht speichern')}${foot()}`;
  } else {
    const text = open === -1 ? 'Alle Sätze gemacht' : c.sets === 1 ? 'Satz gemacht' : `Alle ${c.sets} Sätze gemacht`;
    /* Die Anzeige: oben gross die Zahl, darunter die Tasten, mit denen man sie ändert. */
    const zahl = (n, name, attrs = '') => `<span class="zahl"${attrs}><b>${n}</b><small>${name}</small></span>`;
    /* Beide Zahlen sind gleich gross, so gross, dass auch die längere passt. */
    const stellen = Math.max(...[w, String(reps)].map(t => t.replace(',', '').length + (t.includes(',') ? .4 : 0)));
    const werte = done ? `<div class="anzeige o"><div class="feld"><span class="zahl fertig">${ICON.haken}<small>${text}</small></span></div></div>`
      : `<div class="anzeige o" style="--z:${stellen}"><button class="feld" data-a="weight" data-v="${id}" aria-label="Gewicht ${w} kg ändern">${zahl(w, 'kg')}<span class="reihe"><span>Ändern</span></span></button>
        <div class="feld">${zahl(reps, 'Wdh.', ' aria-live="polite"')}<span class="reihe"><button data-a="reps" data-v="-1" aria-label="Eine Wiederholung weniger">${ICON.minus}</button><button data-a="reps" data-v="1" aria-label="Eine Wiederholung mehr">${ICON.plus}</button></span></div></div>`;
    const uhr = resting ? `<div class="anzeige p"><div class="feld"><span class="zahl zeit"><b id="restTime" class="uhr" role="timer"></b><small>${done ? text : `Danach ${w} kg × ${reps}`}</small></span>
        <span class="reihe"><button data-a="rest" data-v="-15" aria-label="15 Sekunden kürzer">−15 s</button><button data-a="rest" data-v="15" aria-label="15 Sekunden länger">+15 s</button></span></div></div>` : '';
    pult = deload + saetze(sets, c, id) + `<div class="schau">${werte}${uhr}</div>` + (open === -1 ? haupt('data-a="finish"', 'Training speichern') + foot()
      : done ? haupt(`data-a="jump" data-v="${open}"`, `Weiter: ${DEF[o[open]].s}`) + foot(!missed(a.data[id]) && taste('data-a="mark-fail"', a.data[id].failed ? 'Doch geschafft' : 'Doch nicht geschafft', ' o'))
      : haupt('data-a="done"', 'Satz gemacht') + foot(taste('data-a="fail"', 'Nicht geschafft', ' o')));
  }
  return `<header class="top drei">${taste('data-a="tab" data-v="home" aria-label="Zur Startseite"', ICON.back, ' klein eckig')}
      <div class="mitte"><h1>${DAY[a.type]}</h1>${syncTag(true)}</div>${taste('data-a="end"', 'Beenden', ' klein')}</header>
    ${board(a)}
    <main id="main" data-k="train-${a.cur}" data-view="train" data-nr="${a.cur}">
      <div class="kopf"><h2 class="exname" style="--n:${def.n.length}">${def.n}</h2>${taste('data-a="mehr" aria-label="Video, Notiz und mehr"', ICON.mehr, ' klein eckig')}</div>
      <div class="notizen">${memo ? `<p class="memo">${esc(memo)}</p>` : ''}${def.note ? `<p class="small">${def.note}</p>` : ''}${hint}</div>
    </main>
    <div class="dock pult${resting && restLeft(a) ? ' pause' : ''}"${resting ? ` id="rest" style="--p:${restP(a)}"` : ''}>${pult}</div>`;
}

/* [Art, Kurztext, neues Ziel]. Eine Wiederholung mehr ist der Normalfall, das sagt schon die Zahl. */
function resultText(e) {
  const next = `${kg(e.next.w)} kg × ${e.next.reps}`;
  if (e.res === 'weight') return ['up', 'Gewicht hoch', next];
  if (e.res === 'rep') return ['', '', next];
  if (e.res === 'partial') return ['', 'Nicht alle Sätze, bleibt', next];
  return ['warn', e.deload != null ? `Bleibt. 3× nicht geschafft, Vorschlag ${kg(e.deload)} kg` : 'Bleibt', next];
}
function vSummary() {
  const rec = allSessions().find(s => s.id === summaryId);
  if (!rec) { view = 'home'; return vHome(); }
  const u = S.undo.v && S.undo.v.sid === rec.id ? S.undo.v : null;
  /* Alle Sätze geschafft: Dann lässt sich die Wertung hier umstellen. */
  const passed = id => { const d = u && u.ex[id] && u.active.data[id]; return !!d && outcome(Object.assign({}, d, {failed:false}), u.ex[id]) === 'success'; };
  return head(`${DAY[rec.type]} gespeichert`) + `<main id="main" data-k="summary" data-view="summary">
      <section class="karte fazit ${rec.type} ja"><p class="satzzahl">${setTotal(rec)}</p><p>${setTotal(rec) === 1 ? 'Satz' : 'Sätze'} in ${many(minutes(rec), 'Minute', 'Minuten')}</p>
        <div class="spur" aria-hidden="true">${rec.ex.map(e => `<span style="--n:${e.sets.length}">${e.sets.map(s => strich(s)).join('')}</span>`).join('')}</div></section>
      <div><h3>Beim nächsten Mal</h3>${rec.ex.some(e => passed(e.id)) ? '<p class="small">Falsch gewertet? Tippe auf die Übung.</p>' : ''}</div>
      <div class="gruppe">${rec.ex.map(e => {
        const [cls, text, next] = resultText(e), key = 'r' + rec.id + e.id;
        const line = `<span>${nameOf(e.id)}${text && `<span class="hin ${cls}">${text}</span>`}</span><span class="num">${next}</span>`;
        if (!passed(e.id)) return `<div class="fest">${line}</div>`;
        return `<details class="weiter" data-ex="${esc(key)}"${openEx.has(key) ? ' open' : ''}><summary>${line}</summary>
          <div class="innen">${taste(`data-a="fail-after" data-v="${esc(e.id)}"`, e.res === 'fail' ? 'Doch geschafft' : 'Nicht geschafft, Gewicht soll bleiben', ' mini')}</div></details>`;
      }).join('')}</div>
    </main>
    <div class="dock">${haupt('data-a="summary-ok"', 'Fertig')}
      ${u ? taste('data-a="reopen"', 'Vertippt? Zurück ins Training') : ''}</div>`;
}

function points(id) {
  const out = [];
  for (const s of allSessions()) {
    const e = s.ex.find(x => x.id === id);
    if (e && e.sets.length) out.push({t:s.t, w:Math.max(...e.sets.map(x => x.w)), sets:e.sets});
  }
  return out;
}
const W = 350, H = 140, PL = 40, PT = 12, PB = 26;
let plot = [];
function chart(pts) {
  const all = pts.map(p => p.w), lo = Math.min(...all), hi = Math.max(...all), t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const x = t => t1 === t0 ? (PL + W) / 2 : PL + 6 + (t - t0) / (t1 - t0) * (W - PL - 12);
  const y = w => hi === lo ? (PT + H - PB) / 2 : PT + (hi - w) / (hi - lo) * (H - PT - PB - 14);
  plot = pts.map(p => ({x:x(p.t), y:y(p.w), p}));
  const guides = [...new Set([hi, lo])].map(v => `<line x1="${PL}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" stroke-opacity=".18" stroke-width="1"/><text x="0" y="${y(v) + 4}">${kg(v)}</text>`).join('');
  const short = t => new Date(t).toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit'});
  const dates = t1 === t0 ? `<text x="${x(t0)}" y="${H - 5}" text-anchor="middle">${short(t0)}</text>`
    : `<text x="${PL}" y="${H - 5}">${short(t0)}</text><text x="${W}" y="${H - 5}" text-anchor="end">${short(t1)}</text>`;
  const last = plot[plot.length - 1], line = plot.map(q => q.x + ',' + q.y).join(' ');
  return `<svg class="chart" id="chart" data-k="chart-${chartEx}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gewichtsverlauf in kg">
    <defs><linearGradient id="flaeche" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>${guides}${dates}
    ${plot.length > 1 ? `<polygon class="flaeche" points="${plot[0].x},${H - PB} ${line} ${last.x},${H - PB}" fill="url(#flaeche)"/>` : ''}
    <line id="cross" x1="${last.x}" x2="${last.x}" y1="${PT}" y2="${H - PB}" stroke="#fff" stroke-opacity=".55" stroke-width="1" visibility="hidden"/>
    <polyline points="${line}" pathLength="1" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    <circle id="focus" cx="${last.x}" cy="${last.y}" r="7" fill="#fff" stroke="var(--k2)" stroke-width="4"/></svg>`;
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
  const sessions = allSessions(), pts = points(chartEx);
  let graph = '<p class="leer">Nach deinem ersten Training mit dieser Übung erscheint hier der Verlauf.</p>';
  if (pts.length) {
    const first = pts[0], last = pts[pts.length - 1], diff = round(last.w - first.w);
    graph = `<p class="readout" id="readout" data-k="readout-${chartEx}"><b>${kg(last.w)}<small>kg</small></b>${pts.length < 2 ? fmtDate(last.t) : diff === 0 ? 'unverändert seit ' + fmtDate(first.t) : (diff > 0 ? '+' : '−') + kg(Math.abs(diff)) + ' kg seit ' + fmtDate(first.t)}</p>${chart(pts)}`;
  }
  const opts = ['upper', 'lower'].map(t => `<optgroup label="${DAY[t]}">${PLAN[t].map(id => `<option value="${id}"${id === chartEx ? ' selected' : ''}>${DEF[id].n}</option>`).join('')}</optgroup>`).join('');
  const hist = sessions.slice(-histMax).reverse().map(s => `<details class="past" data-ex="${esc(s.id)}"${openEx.has(s.id) ? ' open' : ''}>
      <summary><span class="${s.type}"><i class="farbpunkt"></i>${DAY[s.type]}</span><em>${fmtDate(s.t)}, ${minutes(s)} Min.</em></summary>
      <div class="innen"><ul class="list tafel">${s.ex.map(e => `<li><div>${nameOf(e.id)}</div><span class="mal">${repsText(e.sets)}</span><span class="num">${weightText(e.sets)}</span></li>`).join('')}</ul>
      ${taste(`data-a="delete" data-v="${esc(s.id)}"`, 'Training löschen', ' bad')}</div></details>`).join('');
  const stat = (n, label) => `<div class="stat"><b>${n}</b><span>${label}</span></div>`;
  return head('Übersicht') + `<main id="main" data-k="stats" data-view="stats">
    <div class="stats">${stat(thisWeek().length + '/5', 'diese Woche')}${stat(streak(sessions, Date.now()), 'Wochen-Streak')}${stat(sessions.length, sessions.length === 1 ? 'Training' : 'Trainings')}</div>
    <section class="karte verlauf ${PLAN.lower.includes(chartEx) ? 'lower' : 'upper'} ja"><div class="wahlfeld"><select id="exsel" aria-label="Übung wählen">${opts}</select>${ICON.down}</div>${graph}</section>
    <h3>Letzte Trainings</h3>
    ${hist ? `<div class="gruppe">${hist}</div>` : '<p class="muted">Noch keine Trainings gespeichert.</p>'}
    ${sessions.length > histMax ? taste('data-a="older"', 'Ältere anzeigen') : ''}
  </main>` + tabs();
}

/* Eine Zeile im Plan: Name und was beim nächsten Mal dran ist. */
function planZeile(id) {
  const c = S.ex[id], fails = c.deload != null ? 3 : c.fails;
  return `<span>${DEF[id].n}<span class="unter">${striche([], c.sets)}<span class="vh">${many(c.sets, 'Satz', 'Sätze')}</span>${fails ? `<span class="hin warn">${fails}× nicht geschafft</span>` : ''}</span></span>${c.w == null ? '<span class="num offen">offen</span>' : `<span class="num">${kg(c.w)} kg × ${c.reps}</span>`}`;
}
function vPlan() {
  const field = (id, f, label, val) => `<label>${label}<input id="f-${id}-${f}" data-f="${f}" data-id="${id}" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${inputText(val)}"></label>`;
  const group = t => `<section class="gruppe ${t}"><h3>${DAY[t]}</h3>` + PLAN[t].map(id => {
    const c = S.ex[id];
    return `<details data-ex="${id}"${openEx.has(id) ? ' open' : ''}><summary>${planZeile(id)}</summary>
      <div class="innen fields"><label class="wide">Notiz (Sitzhöhe, Griff …)<input id="f-${id}-memo" data-f="memo" data-id="${id}" maxlength="200" enterkeyhint="done" autocomplete="off" value="${esc(memoOf(id))}"></label>
      ${field(id, 'w', 'Gewicht (kg)', c.w)}${field(id, 'reps', 'Wdh. nächstes Mal', c.reps)}
      ${field(id, 'sets', 'Sätze', c.sets)}${field(id, 'step', 'Gewichtsstufe (kg)', c.step)}
      ${field(id, 'min', 'Start-Wdh.', c.min)}${field(id, 'max', 'Obere Zahl', c.max)}
      ${field(id, 'rest', 'Pause (Sekunden)', c.rest)}
      <a class="taste wide" href="${videoUrl(id)}" target="_blank" rel="noopener">Video zur Ausführung</a></div></details>`;
  }).join('') + '</section>';
  const mode = (v, label) => `<button data-a="mode" data-v="${v}" aria-pressed="${S.mode.v === v}">${label}</button>`;
  const zeile = (key, name, stand, inhalt) => `<details data-ex="${key}"${openEx.has(key) ? ' open' : ''}><summary><span>${name}</span>${stand && `<em>${stand}</em>`}</summary><div class="innen">${inhalt}</div></details>`;
  return head('Plan') + `<main id="main" data-k="plan" data-view="plan">
    ${group('upper')}${group('lower')}
    <h3>Einstellungen</h3>
    <div class="gruppe">
      ${zeile('steigern', 'Gewicht erhöhen', '', `<div class="seg" style="--i:${S.mode.v === 'range' ? 0 : 1}"><i class="daumen"></i>${mode('range', 'Bei der oberen Zahl')}${mode('plus2', 'Schon bei Start&nbsp;+&nbsp;2')}</div>
        <p class="small">${S.mode.v === 'range' ? 'Latzug: 8, 9, 10, 11, 12 Wiederholungen, danach mehr Gewicht und wieder 8.' : 'Latzug: 8, 9, 10 Wiederholungen, danach mehr Gewicht und wieder 8.'}</p>`)}
      ${zeile('ton', 'Ton am Pausenende', S.sound.v ? 'an' : 'aus', `<div class="row">${taste(`data-a="sound" aria-pressed="${S.sound.v}"`, `Ton ${S.sound.v ? 'an' : 'aus'}<i class="schalter"></i>`)}${taste('data-a="beep"', 'Ton testen')}</div>
        <p class="small">Nichts zu hören? Beim iPhone den Stummschalter prüfen. Bei gesperrtem Handy oder in einer anderen App kommt kein Ton. Stell darum die automatische Sperre länger ein.</p>`)}
      ${zeile('sicherung', 'Sicherung', '', `<p class="small">Eine Kopie aller Trainings, Gewichte und Notizen, zum Aufbewahren oder für ein anderes Gerät.</p>
        <div class="row">${taste('data-a="backup"', 'Sichern')}${taste('data-a="restore"', 'Einlesen')}</div>`)}
      ${zeile('regeln', 'So rechnet die App', '', `<ul class="rules">
        <li>Zählt als geschafft: jeder Satz mit mindestens den verlangten Wiederholungen. Mehr Wiederholungen zählen mit.</li>
        <li>Nicht geschafft: Gewicht und Wiederholungen bleiben. Nach 3× kommt ein leichterer Vorschlag.</li>
        <li>Mitten in der Übung leichter: gilt nur für heute.</li>
        <li>Ist das nächste Gewicht mehr als 10 % schwerer, sammelst du zuerst mehr Wiederholungen.</li>
        <li>Jede Woche beginnt mit Upper. Eine Woche mit 5 Trainings zählt für den Streak.</li></ul>`)}
    </div>
    <claude-share></claude-share>
  </main>` + tabs();
}

const VIEWS = {home:vHome, train:vTrain, summary:vSummary, stats:vStats, plan:vPlan};
function render() {
  const a = S.active.v, vorher = $('#main') && $('#main').dataset.view;
  if (view === 'train' && !a) view = 'home';
  const html = VIEWS[view]();
  let day = a ? a.type : (pick || ROT[planPos()]);
  if (view === 'stats') day = PLAN.lower.includes(chartEx) ? 'lower' : 'upper';
  if (view === 'summary') day = allSessions().find(s => s.id === summaryId).type;
  document.body.dataset.day = day;
  document.body.dataset.view = view;
  zeichnen(html);
  if (view !== vorher) viewAt = Date.now();
  paintRest();
}
let viewAt = 0;

