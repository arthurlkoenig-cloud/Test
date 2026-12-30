/* ---------- Kleine Röhren: jede ist ein Satz, sie leuchtet, wenn er gemacht ist ---------- */
const strich = s => `<i${s ? ` class="an${s.ok ? '' : ' nein'}"` : ''}></i>`;
const striche = (sets, n) => `<span class="striche" aria-hidden="true">${Array.from({length:Math.max(n, sets.length)}, (_, k) => strich(sets[k])).join('')}</span>`;

/* ---------- Anzeigen ---------- */
const icon = (path, cls = '') => `<svg class="zeichen${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const ICON = {
  back:icon('M14.5 5.5 8 12l6.5 6.5'), down:icon('m6.5 9.5 5.5 5.5 5.5-5.5'), minus:icon('M5.5 12h13'), plus:icon('M5.5 12h13M12 5.5v13'),
  check:icon('m4.8 12.8 4.8 4.8L19.2 7.2'), undo:icon('M8.6 5 4.4 9.2l4.2 4.2M5 9.2h9.2a5 5 0 0 1 0 10H11'), video:icon('M8 6v12l10-6Z', ' voll'),
  note:icon('m4.6 19.4 1.1-4.3L15.9 4.9a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8.9 18.3Z'), later:icon('M12 7.4V12l3 2M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4Z'),
  home:icon('M6.8 6.8v10.4M17.2 6.8v10.4M3.6 9.6v4.8M20.4 9.6v4.8M6.8 12h10.4'), stats:icon('M5.5 19v-6M12 19V5M18.5 19v-9'), plan:icon('M9.5 6.5h10M9.5 12h10M9.5 17.5h10M4.6 6.5h.01M4.6 12h.01M4.6 17.5h.01')
};
/* Ein Knopf mit eigener Fläche. Etwas anderes gibt es nicht: Text allein ist nie ein Knopf. */
const taste = (attrs, text, cls = '') => `<button class="taste${cls}" ${attrs}>${text}</button>`;
function tabs() {
  const t = (v, label) => `<button data-a="tab" data-v="${v}"${view === v ? ' aria-current="page"' : ''}>${ICON[v]}${label}</button>`;
  return `<nav class="tabs" aria-label="Bereiche"><div>${t('home', 'Training')}${t('stats', 'Übersicht')}${t('plan', 'Plan')}</div></nav>`;
}
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const setTotal = s => s.ex.reduce((n, e) => n + e.sets.length, 0);
const minutes = s => Math.max(1, Math.round((s.e - s.t) / 60000) || 1);
const repsText = sets => sets.map(s => s.r == null ? '✕' : s.r).join(', ');
const weightText = sets => [...new Set(sets.map(s => s.w))].map(kg).join(' / ') + ' kg';
const head = title => `<header class="top"><h1>${title}</h1>${syncTag(false)}</header>`;

function vHome() {
  const sessions = allSessions(), week = thisWeek(), a = S.active.v, turn = ROT[planPos()], weeks = streak(sessions, Date.now());
  const type = a ? a.type : (pick || turn);
  let p = planPos(), days = '';
  for (let i = 0; i < 5; i++) {
    const s = week[i], next = i === week.length, planned = s ? null : ROT[p++ % 5];
    const t = s ? s.type : next && a ? a.type : planned;
    days += `<i role="img" class="${t}${s ? ' done' : ''}" aria-label="${DAY[t]} ${s ? 'erledigt' : 'offen'}"></i>`;
  }
  /* Wechselt die Wahl, zündet die neue Taste wie eine Leuchtröhre. */
  const before = $('.tag[aria-pressed="true"]'), fresh = before && before.dataset.v !== type;
  const choice = a
    ? `<div class="tage"><button class="tag an ${a.type}" data-a="resume"><b>${DAY[a.type]}</b><span>Läuft seit ${fmtDate(a.start)}<br>${doneSets(a)} von ${allSets(a)} Sätzen</span>${figur(a.type)}</button></div>
       <div class="row">${taste('data-a="save-open"', 'Speichern')}${taste('data-a="discard"', 'Verwerfen')}</div>`
    : `<div class="tage" role="group" aria-label="Training wählen">${['upper', 'lower'].map(t => `<button class="tag ${t}${fresh && t === type ? ' neu' : ''}" data-a="pick" data-v="${t}" aria-pressed="${t === type}"><b>${DAY[t]}</b><span>${t === turn ? 'Als Nächstes dran' : many(PLAN[t].length, 'Übung', 'Übungen')}</span>${figur(t)}</button>`).join('')}</div>`;
  const rows = PLAN[type].map(id => {
    const c = S.ex[id], fails = c.deload != null ? 3 : c.fails;
    return `<li><div>${DEF[id].n}${fails ? `<span class="hin warn">${fails}× nicht geschafft</span>` : ''}</div>
      <span class="mal">${c.sets} × ${c.reps}</span><span class="num">${c.w == null ? 'offen' : kg(c.w) + ' kg'}</span></li>`;
  }).join('');
  return head('Satz für Satz') + `<main id="main" data-view="home">
    <div class="woche"><div class="striche">${days}</div>
      <p class="zeile small"><span>${week.length} von 5 diese Woche</span>${weeks ? `<span>Streak: ${many(weeks, 'Woche', 'Wochen')}</span>` : ''}</p></div>
    <div>${choice}<ul class="list tafel">${rows}</ul></div>
  </main>
  <div class="dock">${a
    ? `${restOn(a) ? '<p id="restHome"></p>' : ''}<button class="primary" data-a="resume">${ICON.video}Weitermachen</button>`
    : `<button class="primary" data-a="start" data-v="${type}"${waiting ? ' disabled' : ''}>${waiting ? 'Lade deine Daten…' : ICON.video + DAY[type] + ' starten'}</button>`}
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

/* Oben im Training: alle Übungen als Knöpfe mit Namen, darunter ihre Sätze als Striche. Antippen wechselt die Übung. */
const board = a => order(a).map((id, i) => {
  const sets = a.data[id] ? a.data[id].sets : [], n = S.ex[id].sets;
  return `<button class="chip${isDone(a, id) ? ' fertig' : ''}" data-a="jump" data-v="${i}"${i === a.cur ? ' aria-current="step"' : ''}><span>${DEF[id].s}</span>${striche(sets, n)}<span class="vh">${sets.length} von ${n} Sätzen</span></button>`;
}).join('');
/* Die Sätze der aktuellen Übung mit den Wiederholungen. Antippen hakt den nächsten ab, einen gemachten korrigiert es. */
const fields = (sets, n, reps, goal, fresh, todo) => Array.from({length:Math.max(n, sets.length)}, (_, k) => {
  const s = sets[k], now = k === sets.length;
  if (!s) return now && todo ? `<button class="set now" data-a="done" aria-label="Satz ${k + 1} abhaken">${reps}</button>` : `<div role="img" class="set" aria-label="Satz ${k + 1} offen">${goal}</div>`;
  return `<button class="set ${s.ok ? 'ok' : 'no'}${fresh && k === sets.length - 1 ? ' neu' : ''}" data-a="fix" data-v="${k}" aria-label="Satz ${k + 1}: ${s.ok ? 'geschafft' : 'nicht geschafft'}${s.r == null ? '' : `, ${many(s.r, 'Wiederholung', 'Wiederholungen')}`}. Ändern">${s.r == null ? '✕' : s.r}</button>`;
}).join('');

function vTrain() {
  const a = S.active.v, o = order(a), id = o[a.cur], c = S.ex[id], def = DEF[id], sets = a.data[id] ? a.data[id].sets : [];
  const done = isDone(a, id), open = nextOpen(a), resting = restOn(a), reps = adj != null ? adj : c.reps, w = kg(c.w), memo = memoOf(id);
  const fresh = a.acts.length > actsSeen ? a.acts[a.acts.length - 1].id : null;
  actsSeen = a.acts.length;

  let hint = '';
  if (c.w >= 4 * c.step && c.rest >= 150 && !sets.length) {
    const r = f => kg(Math.round(c.w * f / c.step) * c.step);
    hint = `<p class="small">Aufwärmen ohne Zählen: <span class="nb">8 × ${r(0.5)} kg</span>, dann <span class="nb">4 × ${r(0.75)} kg</span></p>`;
  }
  if (c.w != null && jumpAt(c) > topReps(c)) hint += `<p class="small">Der Sprung auf ${kg(c.w + c.step)} kg ist gross: Das Gewicht geht erst ab ${jumpAt(c)} Wiederholungen hoch.</p>`;

  /* In der Pause steht statt des Vorschlags, was danach kommt. */
  const deload = c.deload != null && c.deload < c.w && !done ? `<div class="card alert${resting ? ' o' : ''}"><p>${c.fails}× nicht geschafft. <b>Lieber ${kg(c.deload)} kg nehmen?</b></p>
    ${taste(`data-a="deload-yes" data-v="${id}"`, 'Ja')}${taste(`data-a="deload-no" data-v="${id}"`, 'Nein')}</div>` : '';

  /* Klassen: p nur in der Pause, o nur ausserhalb, l nur gleich nach der Pause, n dann gerade nicht. */
  const time = resting ? '<span id="restTime" role="timer"></span>' : '';
  const main = (attrs, text) => `<button class="primary" ${attrs}>${text}</button>`;
  /* Die zwei unteren Knöpfe sind immer da, damit der Hauptknopf nie wandert und keiner den Platz tauscht. */
  const foot = left => `<div class="row">${resting ? taste('data-a="rest-skip"', 'Pause beenden', ' p') : ''}${left || '<span class="o"></span>'}${taste(`data-a="undo"${a.acts.length ? '' : ' disabled'}`, ICON.undo + 'Rückgängig')}</div>`;
  let pult;
  if (!done && c.w == null) {
    pult = `<p class="frage">Dein Startgewicht${resting ? `<span class="p">Pause ${time}</span>` : ''}</p>
      <p class="small">Ziel sind ${c.sets} × ${c.reps}. Nimm so viel, dass nach jedem Satz noch 2 bis 3 Wiederholungen möglich wären.</p>`
      + stepper('startW', drafts[id] || '', c.step, 'kg') + main(`data-a="start-weight" data-v="${id}"`, 'Gewicht speichern') + foot();
  } else {
    const last = done ? null : lastEntry(id), lastW = last && weightText(last.sets), digits = w.replace(',', '').length + (w.includes(',') ? .5 : 0);
    const text = open === -1 ? 'Alle Sätze gemacht' : done ? `Alle ${c.sets} Sätze gemacht` : last ? `Letztes Mal ${lastW === w + ' kg' ? '' : lastW + ': '}<span class="nb">${repsText(last.sets)}</span>` : '';
    const less = 'Eine Wiederholung weniger', more = 'Eine Wiederholung mehr';
    const info = deload && !resting ? '' : `<div class="info${deload ? ' p' : ''}"><span class="o n">${text}</span>${resting ? `<span class="p">${done ? text : `Danach <b class="nb">${w} kg × ${reps}</b>`}</span>${done ? '' : taste(`data-a="weight" data-v="${id}" aria-label="Gewicht ${w} kg ändern"`, 'Ändern', ' p')}<span class="l vorbei">Pause vorbei</span>${taste('data-a="rest" data-v="15" aria-label="15 Sekunden länger"', '+15 s', ' l')}` : ''}</div>`;
    const values = `<div class="werte o${done ? ' fertig' : ''}">
        <div class="wert" style="--z:${digits}"><b>${w}<small>kg</small></b>${taste(`data-a="weight" data-v="${id}" aria-label="Gewicht ${w} kg ändern"`, 'Gewicht ändern')}</div>
        <div class="wert" style="--z:2.4"><b aria-live="polite">${reps}<small>Wdh.</small></b>${done ? '' : `<div class="paar">${taste(`data-a="reps" data-v="-1" aria-label="${less}"`, ICON.minus)}${taste(`data-a="reps" data-v="1" aria-label="${more}"`, ICON.plus)}</div>`}</div></div>`;
    const clock = resting ? `<div class="uhr p"><b class="zeit">${time}</b><div class="stapel">${taste('data-a="rest" data-v="15" aria-label="15 Sekunden länger"', '+15 s')}${taste('data-a="rest" data-v="-15" aria-label="15 Sekunden kürzer"', '−15 s')}</div></div>` : '';
    pult = deload + info + values + clock + (open === -1 ? main('data-a="finish"', ICON.check + 'Training speichern') + foot()
      : done ? main(`data-a="jump" data-v="${open}"`, `Weiter: ${DEF[o[open]].s}`) + foot(missed(a.data[id]) ? '' : taste('data-a="mark-fail"', a.data[id].failed ? 'Doch geschafft' : 'Doch nicht geschafft', ' o'))
      : main('data-a="done"', ICON.check + 'Satz gemacht') + foot(taste('data-a="fail"', 'Nicht geschafft', ' o')));
  }
  return `<header class="top drei">${taste('data-a="tab" data-v="home" aria-label="Zur Startseite"', ICON.back, ' zurueck')}
      <h1>${DAY[a.type]}</h1>${syncTag(true)}${taste('data-a="end"', 'Beenden')}</header>
    <nav class="leiste" aria-label="Übungen">${board(a)}</nav>
    <main id="main" data-view="train" data-uebung="${id}">
      <h2 class="exname">${def.n}</h2>
      <div class="saetze">${fields(sets, c.sets, reps, c.reps, fresh === id, c.w != null)}</div>
      <div class="hilfen"><a class="taste" href="${videoUrl(id)}" target="_blank" rel="noopener">${ICON.video}Video</a>${taste(`data-a="memo" data-v="${id}"`, ICON.note + 'Notiz')}${done ? '' : taste('data-a="later" aria-label="Gerät besetzt? Später machen"', ICON.later + 'Später machen')}</div>
      <div class="notizen">${memo ? `<p class="memo">${esc(memo)}</p>` : ''}${def.note ? `<p class="small">${def.note}</p>` : ''}${hint}</div>
    </main>
    <div class="dock pult"${resting ? ' id="rest"' : ''}>${pult}</div>`;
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
  return head(`${DAY[rec.type]} gespeichert`) + `<main id="main" data-view="summary">
      <div class="fazit"><p class="satzzahl">${setTotal(rec)}</p><p>${setTotal(rec) === 1 ? 'Satz' : 'Sätze'} in ${many(minutes(rec), 'Minute', 'Minuten')}</p>${figur(rec.type)}</div>
      <div><h3>Beim nächsten Mal</h3>${rec.ex.some(e => passed(e.id)) ? '<p class="small">Falsch gewertet? Tippe auf die Übung.</p>' : ''}</div>
      <div class="stapelliste">${rec.ex.map(e => {
        const [cls, text, next] = resultText(e), key = 'r' + rec.id + e.id;
        const line = `<span>${nameOf(e.id)}<span class="hin ${cls}">${text}</span></span><span class="num">${next}</span>`;
        if (!passed(e.id)) return `<div class="fest">${line}</div>`;
        return `<details class="weiter" data-ex="${esc(key)}"${openEx.has(key) ? ' open' : ''}><summary>${line}${ICON.down}</summary>
          <div class="innen">${taste(`data-a="fail-after" data-v="${esc(e.id)}"`, e.res === 'fail' ? 'Doch geschafft' : 'Nicht geschafft, Gewicht soll bleiben', ' mini')}</div></details>`;
      }).join('')}</div>
    </main>
    <div class="dock"><button class="primary" data-a="summary-ok">Fertig</button>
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
const W = 350, H = 140, PL = 40, PR = 8, PT = 12, PB = 26;
let plot = [];
function chart(pts) {
  const all = pts.map(p => p.w), lo = Math.min(...all), hi = Math.max(...all), t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const x = t => t1 === t0 ? (PL + W - PR) / 2 : PL + 6 + (t - t0) / (t1 - t0) * (W - PL - PR - 12);
  const y = w => hi === lo ? (PT + H - PB) / 2 : PT + (hi - w) / (hi - lo) * (H - PT - PB - 14);
  plot = pts.map(p => ({x:x(p.t), y:y(p.w), p}));
  const guides = [...new Set([hi, lo])].map(v => `<line x1="${PL}" x2="${W - PR}" y1="${y(v)}" y2="${y(v)}" stroke="var(--linie)" stroke-width="1"/><text x="0" y="${y(v) + 4}">${kg(v)}</text>`).join('');
  const short = t => new Date(t).toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit'});
  const dates = t1 === t0 ? `<text x="${x(t0)}" y="${H - 5}" text-anchor="middle">${short(t0)}</text>`
    : `<text x="${PL}" y="${H - 5}">${short(t0)}</text><text x="${W - PR}" y="${H - 5}" text-anchor="end">${short(t1)}</text>`;
  const last = plot[plot.length - 1], line = plot.map(q => q.x + ',' + q.y).join(' ');
  return `<svg class="chart" id="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gewichtsverlauf in kg">
    <defs><linearGradient id="flaeche" x2="0" y2="1"><stop stop-color="var(--farbe)" stop-opacity=".62"/><stop offset="1" stop-color="var(--farbe)" stop-opacity="0"/></linearGradient></defs>${guides}${dates}
    ${plot.length > 1 ? `<polygon points="${plot[0].x},${H - PB} ${line} ${last.x},${H - PB}" fill="url(#flaeche)"/>` : ''}
    <line id="cross" x1="${last.x}" x2="${last.x}" y1="${PT}" y2="${H - PB}" stroke="var(--ink-3)" stroke-width="1" visibility="hidden"/>
    <polyline points="${line}" fill="none" stroke="rgb(var(--hof))" stroke-opacity=".34" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${line}" fill="none" stroke="var(--hell)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <circle id="focus" cx="${last.x}" cy="${last.y}" r="6" fill="#fff" stroke="#000" stroke-width="3"/></svg>`;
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
  let graph = '<p class="muted" style="margin-top:14px">Nach deinem ersten Training mit dieser Übung erscheint hier der Verlauf.</p>';
  if (pts.length) {
    const first = pts[0], last = pts[pts.length - 1], diff = round(last.w - first.w);
    graph = `<p class="readout" id="readout"><b>${kg(last.w)}<small>kg</small></b>${pts.length < 2 ? fmtDate(last.t) : diff === 0 ? 'unverändert seit ' + fmtDate(first.t) : (diff > 0 ? '+' : '−') + kg(Math.abs(diff)) + ' kg seit ' + fmtDate(first.t)}</p>${chart(pts)}
      <ul class="list tafel">${pts.slice(-3).reverse().map(p => `<li><div>${fmtDate(p.t)}</div><span class="mal">${repsText(p.sets)}</span><span class="num">${kg(p.w)} kg</span></li>`).join('')}</ul>`;
  }
  const opts = ['upper', 'lower'].map(t => `<optgroup label="${DAY[t]}">${PLAN[t].map(id => `<option value="${id}"${id === chartEx ? ' selected' : ''}>${DEF[id].n}</option>`).join('')}</optgroup>`).join('');
  const hist = sessions.slice(-histMax).reverse().map(s => `<details class="past" data-ex="${esc(s.id)}"${openEx.has(s.id) ? ' open' : ''}>
      <summary><span class="${s.type}"><i class="farbpunkt"></i>${DAY[s.type]}</span><em>${fmtDate(s.t)}, ${minutes(s)} Min.</em>${ICON.down}</summary>
      <div class="innen"><ul class="list tafel">${s.ex.map(e => `<li><div>${nameOf(e.id)}</div><span class="mal">${repsText(e.sets)}</span><span class="num">${weightText(e.sets)}</span></li>`).join('')}</ul>
      ${taste(`data-a="delete" data-v="${esc(s.id)}"`, 'Training löschen', ' bad')}</div></details>`).join('');
  const stat = (n, label) => `<div class="stat"><b>${n}</b><span>${label}</span></div>`;
  return head('Übersicht') + `<main id="main" data-view="stats">
    <div class="stats">${stat(thisWeek().length + '/5', 'diese Woche')}${stat(streak(sessions, Date.now()), 'Wochen-Streak')}${stat(sessions.length, sessions.length === 1 ? 'Training' : 'Trainings')}</div>
    <div><div class="wahlfeld"><select id="exsel" aria-label="Übung wählen">${opts}</select>${ICON.down}</div>${graph}</div>
    <h3>Letzte Trainings</h3>
    ${hist ? `<div class="stapelliste">${hist}</div>` : '<p class="muted">Noch keine Trainings gespeichert.</p>'}
    ${sessions.length > histMax ? taste('data-a="older"', 'Ältere anzeigen') : ''}
  </main>` + tabs();
}

function vPlan() {
  const field = (id, f, label, val) => `<label>${label}<input id="f-${id}-${f}" data-f="${f}" data-id="${id}" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${inputText(val)}"></label>`;
  const group = t => `<h3>${DAY[t]}</h3><div class="stapelliste">` + PLAN[t].map(id => {
    const c = S.ex[id];
    return `<details data-ex="${id}"${openEx.has(id) ? ' open' : ''}><summary><span>${DEF[id].n}</span><em>${c.sets} × ${c.min}–${topReps(c)}</em>${ICON.down}</summary>
      <div class="innen fields"><label class="wide">Notiz (Sitzhöhe, Griff …)<input id="f-${id}-memo" data-f="memo" data-id="${id}" maxlength="200" enterkeyhint="done" autocomplete="off" value="${esc(memoOf(id))}"></label>
      ${field(id, 'w', 'Gewicht (kg)', c.w)}${field(id, 'reps', 'Wdh. nächstes Mal', c.reps)}
      ${field(id, 'sets', 'Sätze', c.sets)}${field(id, 'step', 'Gewichtsstufe (kg)', c.step)}
      ${field(id, 'min', 'Start-Wdh.', c.min)}${field(id, 'max', 'Obere Zahl', c.max)}
      ${field(id, 'rest', 'Pause (Sekunden)', c.rest)}
      <a class="taste wide" href="${videoUrl(id)}" target="_blank" rel="noopener">${ICON.video}Video zur Ausführung</a></div></details>`;
  }).join('') + '</div>';
  const mode = (v, label) => `<button data-a="mode" data-v="${v}" aria-pressed="${S.mode.v === v}">${label}</button>`;
  return head('Plan') + `<main id="main" data-view="plan">
    ${group('upper')}${group('lower')}
    <h3>Gewicht erhöhen</h3>
    <div class="seg">${mode('range', 'Bei der oberen Zahl')}${mode('plus2', 'Schon bei Start&nbsp;+&nbsp;2')}</div>
    <p class="small">${S.mode.v === 'range' ? 'Latzug: 8, 9, 10, 11, 12 Wiederholungen, danach mehr Gewicht und wieder 8.' : 'Latzug: 8, 9, 10 Wiederholungen, danach mehr Gewicht und wieder 8.'}</p>
    <details data-ex="regeln"${openEx.has('regeln') ? ' open' : ''}><summary><span>So rechnet die App</span>${ICON.down}</summary>
      <div class="innen"><ul class="rules">
        <li>Zählt als geschafft: jeder Satz mit mindestens den verlangten Wiederholungen. Mehr Wiederholungen zählen mit.</li>
        <li>Nicht geschafft: Gewicht und Wiederholungen bleiben. Nach 3× kommt ein leichterer Vorschlag.</li>
        <li>Mitten in der Übung leichter: gilt nur für heute.</li>
        <li>Ist das nächste Gewicht mehr als 10 % schwerer, sammelst du zuerst mehr Wiederholungen.</li>
        <li>Jede Woche beginnt mit Upper. Eine Woche mit 5 Trainings zählt für den Streak.</li>
      </ul></div></details>
    <h3>Ton am Pausenende</h3>
    <div class="row">${taste(`data-a="sound" aria-pressed="${S.sound.v}"`, `Ton ${S.sound.v ? 'an' : 'aus'}<i class="schalter"></i>`)}${taste('data-a="beep"', 'Ton testen')}</div>
    <p class="small">Nichts zu hören? Beim iPhone den Stummschalter prüfen. Bei gesperrtem Handy oder in einer anderen App kommt kein Ton. Stell darum die automatische Sperre länger ein.</p>
    <h3>Sicherung</h3>
    <p class="small">Eine Kopie aller Trainings, Gewichte und Notizen, zum Aufbewahren oder für ein anderes Gerät.</p>
    <div class="row">${taste('data-a="backup"', 'Sichern')}${taste('data-a="restore"', 'Einlesen')}</div>
    <claude-share></claude-share>
  </main>` + tabs();
}

const VIEWS = {home:vHome, train:vTrain, summary:vSummary, stats:vStats, plan:vPlan};
function render() {
  const a = S.active.v;
  if (view === 'train' && !a) view = 'home';
  const app = $('#app'), old = $('#main'), y = old ? old.scrollTop : 0;
  let day = a ? a.type : (pick || ROT[planPos()]);
  if (view === 'stats') day = PLAN.lower.includes(chartEx) ? 'lower' : 'upper';
  if (view === 'summary') { const rec = allSessions().find(s => s.id === summaryId); if (rec) day = rec.type; }
  document.body.dataset.day = day;
  /* Nur ein eben gemachter Satz rastet sichtbar ein, nicht alle beim Öffnen. */
  const staged = view === 'train' && old && old.dataset.view === 'train';
  if (!staged) actsSeen = Infinity;
  app.innerHTML = VIEWS[view]();
  /* Dieselbe Seite bleibt, wo sie war. Eine andere Übung beginnt oben. */
  const m = $('#main');
  if (m && old && m.dataset.view === old.dataset.view && m.dataset.uebung === old.dataset.uebung) m.scrollTop = y;
  if (!old || m.dataset.view !== old.dataset.view) viewAt = Date.now();
  /* Neue Pause: Die Röhre sinkt sichtbar nach unten, bevor sie wieder steigt. */
  const end = view === 'train' && restOn(a) ? a.rest.end : 0, pult = staged && end && end !== restSeen && $('#rest');
  restSeen = end;
  if (pult) {
    pult.classList.add('leert'); pult.getBoundingClientRect(); getComputedStyle(pult, '::before').transform;
    setTimeout(() => pult.classList.remove('leert'), 600);
  }
  paintRest();
}
let restSeen = 0, actsSeen = 0, viewAt = 0;
