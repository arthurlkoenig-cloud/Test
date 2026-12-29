/* ---------- Lichter: jedes ist ein Satz, an heisst gemacht ---------- */
const lamp = (s, fresh) => `<i class="${!s ? '' : s.ok ? 'an' : 'an rot'}${fresh ? ' neu' : ''}"></i>`;
const lamps = (sets, n, fresh) => `<span class="lampen" aria-hidden="true">${Array.from({length:Math.max(n, sets.length)}, (_, k) => lamp(sets[k], fresh && k === sets.length - 1)).join('')}</span>`;

/* ---------- Anzeigen ---------- */
const icon = path => `<svg class="zeichen" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const ICON = {
  back:icon('M14.5 5.5 8 12l6.5 6.5'), down:icon('m6.5 9.5 5.5 5.5 5.5-5.5'), minus:icon('M5.5 12h13'), plus:icon('M5.5 12h13M12 5.5v13'),
  more:'<svg class="zeichen punkte" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>'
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
  const sessions = allSessions(), week = thisWeek(), a = S.active.v, turn = ROT[planPos()], weeks = streak(sessions, Date.now());
  const type = a ? a.type : (pick || turn);
  let p = planPos(), plates = '';
  for (let i = 0; i < 5; i++) {
    const s = week[i], next = i === week.length, planned = s ? null : ROT[p++ % 5];
    const t = s ? s.type : next && a ? a.type : planned;
    plates += `<div role="img" class="feld plate ${t}${s ? ' done' : next ? ' next' : ''}" aria-label="${DAY[t]} ${s ? 'erledigt' : 'offen'}"><b>${DAY[t]}</b></div>`;
  }
  const title = a
    ? `<div class="wahl"><span>${DAY[a.type]} läuft</span></div>
       <p class="muted">${doneSets(a)} von ${allSets(a)} Sätzen, begonnen ${fmtDate(a.start)}</p>
       <div class="taten"><button data-a="save-open">Speichern</button><button data-a="discard">Verwerfen</button></div>`
    : `<div class="wahl" role="group" aria-label="Training wählen">${['upper', 'lower'].map(t => `<button data-a="pick" data-v="${t}" aria-pressed="${t === type}">${DAY[t]}</button>`).join('')}</div>
       ${type === turn ? '' : `<p class="muted">Dran wäre ${DAY[turn]}.</p>`}`;
  const rows = PLAN[type].map(id => {
    const c = S.ex[id], fails = c.deload != null ? 3 : c.fails;
    return `<li><div>${DEF[id].n}${fails ? `<span class="tag warn">${fails}× nicht geschafft</span>` : ''}</div>
      <span class="mal">${c.sets} × ${c.reps}</span><span class="num">${c.w == null ? 'offen' : kg(c.w) + ' kg'}</span></li>`;
  }).join('');
  return head('Satz für Satz') + `<main id="main" data-view="home">
    <div class="woche"><div class="felder">${plates}</div>
      <p class="zeile small"><span>${week.length} von 5 diese Woche</span>${weeks ? `<span>Streak: ${many(weeks, 'Woche', 'Wochen')}</span>` : ''}</p></div>
    <div>${title}<ul class="list tafel">${rows}</ul></div>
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

/* Oben im Training: alle Übungen mit Namen, darunter ihre Sätze als kleine Lichter. Antippen wechselt die Übung. */
const board = (a, fresh) => order(a).map((id, i) => {
  const sets = a.data[id] ? a.data[id].sets : [], n = S.ex[id].sets;
  return `<button class="chip${isDone(a, id) ? ' fertig' : ''}" data-a="jump" data-v="${i}"${i === a.cur ? ' aria-current="step"' : ''}><span>${DEF[id].s}</span>${lamps(sets, n, fresh === id)}<span class="vh">${sets.length} von ${n} Sätzen</span></button>`;
}).join('');
/* Die Sätze der aktuellen Übung als grosse Felder mit den Wiederholungen. Ein gemachtes antippen korrigiert es. */
const fields = (sets, n, reps, goal, fresh) => Array.from({length:Math.max(n, sets.length)}, (_, k) => {
  const s = sets[k], now = k === sets.length;
  if (!s) return `<div role="img" class="feld set${now ? ' now' : ''}" aria-label="Satz ${k + 1} offen"><b>${now ? reps : goal}</b></div>`;
  return `<button class="feld set ${s.ok ? 'ok' : 'no rot'}${fresh && k === sets.length - 1 ? ' neu' : ''}" data-a="fix" data-v="${k}" aria-label="Satz ${k + 1}: ${s.ok ? 'geschafft' : 'nicht geschafft'}${s.r == null ? '' : `, ${many(s.r, 'Wiederholung', 'Wiederholungen')}`}. Ändern"><b>${s.r == null ? '✕' : s.r}</b></button>`;
}).join('');

/* Hinweis, falls der Bildschirm nicht wach bleiben darf. */
const wakeHint = () => `<p class="small" id="wake"${wake === 'no' ? '' : ' hidden'}>Der Bildschirm kann hier ausgehen. Stell die automatische Sperre länger ein.</p>`;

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

  const deload = c.deload != null && c.deload < c.w && !done ? `<div class="card alert"><p>${c.fails}× nicht geschafft.<b>Lieber ${kg(c.deload)} kg nehmen?</b></p>
    <button class="secondary" data-a="deload-yes" data-v="${id}">Ja</button><button class="secondary" data-a="deload-no" data-v="${id}">Nein</button></div>` : '';

  /* Eine grosse Zeile: Gewicht mal Wiederholungen, in der Pause die Restzeit. Der Regler daneben ändert, was gross dasteht. */
  const control = (cls, action, step, unit, less, more) => `<div class="regler ${cls}"><button data-a="${action}" data-v="${-step}" aria-label="${less}">${ICON.minus}</button><span aria-hidden="true">${unit}</span><button data-a="${action}" data-v="${step}" aria-label="${more}">${ICON.plus}</button></div>`;
  const time = resting ? '<span id="restTime" role="timer"></span>' : '', seconds = resting ? control('p', 'rest', 15, '15 s', '15 Sekunden kürzer', '15 Sekunden länger') : '';
  const digits = (w + reps).replace(',', '').length + (w.includes(',') ? .45 : 0);
  const value = `<div class="wert o${done ? ' fertig' : ''}" style="--z:${digits}"><button data-a="weight" data-v="${id}" aria-label="Gewicht ${w} kg ändern">${w}<small>kg</small></button><span class="mal">×</span><span aria-live="polite">${reps}</span></div>`;
  const after = resting ? '<span class="l vorbei">Pause vorbei</span><button class="l" data-a="rest" data-v="15" aria-label="15 Sekunden länger">+15 s</button>' : '';
  /* Der Text liegt doppelt: hell auf der leeren Röhre, dunkel auf dem geladenen Teil. */
  const main = (attrs, text) => `<button class="primary" ${attrs}><span>${text}</span><span class="voll" aria-hidden="true">${text}</span></button>`;
  const foot = left => `<div class="zeile">${resting ? '<button class="ghost p" data-a="rest-skip">Pause beenden</button>' : ''}${left || '<span class="o"></span>'}${a.acts.length ? '<button class="ghost" data-a="undo">Rückgängig</button>' : ''}</div>`;
  /* Klassen: p nur in der Pause, o nur ausserhalb, l nur gleich nach der Pause, n dann gerade nicht. */
  let dock;
  if (!done && c.w == null) {
    dock = `${resting ? `<div class="info p"><p><span>Pause ${time}</span></p>${seconds}</div>` : ''}
      <p class="frage">Erstes Mal: Mit welchem Gewicht startest du?</p>
      <p class="small">Ziel sind ${c.sets} × ${c.reps}. Nimm so viel, dass nach jedem Satz noch 2 bis 3 Wiederholungen möglich wären.</p>`
      + stepper('startW', drafts[id] || '', c.step, 'kg') + `<button class="primary" data-a="start-weight" data-v="${id}">Gewicht speichern</button>` + foot();
  } else {
    const last = done ? null : lastEntry(id), lastW = last && weightText(last.sets);
    const text = open === -1 ? 'Alle Sätze gemacht' : done ? `Alle ${c.sets} Sätze gemacht` : last ? `Letztes Mal ${lastW === w + ' kg' ? '' : lastW + ': '}<span class="nb">${repsText(last.sets)}</span>` : '';
    const info = `<div class="info"><p><span class="o n">${text}</span>${resting ? `<button class="p" data-a="weight" data-v="${id}" aria-label="Danach ${w} kg mal ${reps}. Gewicht ändern">${done ? text : `Danach ${w} kg × ${reps}`}</button>` : ''}${after}</p>${done ? '' : control('o', 'reps', 1, 'Wdh.', 'Eine Wiederholung weniger', 'Eine Wiederholung mehr')}${seconds}</div>`;
    dock = `<div class="gross">${value}${resting ? `<div class="zeit p">${time}</div>` : ''}</div>` + info + (open === -1 ? main('data-a="finish"', 'Training speichern') + foot()
      : done ? main(`data-a="jump" data-v="${open}"`, `Weiter: ${DEF[o[open]].s}`) + foot(missed(a.data[id]) ? '' : `<button class="ghost o" data-a="mark-fail">${a.data[id].failed ? 'Doch geschafft' : 'Doch nicht geschafft'}</button>`)
      : main('data-a="done"', 'Satz gemacht') + foot('<button class="ghost o" data-a="fail">Nicht geschafft</button>'));
  }
  return `<header class="top drei"><button class="zurueck" data-a="tab" data-v="home" aria-label="Zur Startseite">${ICON.back}</button>
      <h1>${DAY[a.type]}</h1><button class="ghost" data-a="end">Beenden</button></header>
    <nav class="leiste" aria-label="Übungen">${board(a, fresh)}</nav>
    <main id="main" data-view="train" data-uebung="${id}">
      <h2 class="exname">${def.n}</h2>
      <div class="felder saetze">${fields(sets, c.sets, reps, c.reps, fresh === id)}</div>
      <div class="dazu"><div>${memo ? `<button class="memo" data-a="memo" data-v="${id}"><span>${esc(memo)}</span></button>` : ''}${def.note ? `<p class="small">${def.note}</p>` : ''}${hint}</div>
        <button class="mehr" data-a="mehr" aria-label="Video, Notiz und mehr">${ICON.more}</button></div>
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
  return head(`${DAY[rec.type]} gespeichert`) + `<main id="main" data-view="summary">
      <div><p class="satzzahl">${many(setTotal(rec), 'Satz', 'Sätze')}</p><p class="muted">in ${many(minutes(rec), 'Minute', 'Minuten')}</p></div>
      <div><h3>Beim nächsten Mal</h3>${rec.ex.some(e => passed(e.id)) ? '<p class="small">Falsch gewertet? Tippe auf die Übung.</p>' : ''}</div>
      <div>${rec.ex.map(e => {
        const [cls, text, next] = resultText(e), key = 'r' + rec.id + e.id;
        const line = `<span>${nameOf(e.id)}<span class="tag ${cls}">${lamps(e.sets, 0)}${text}</span></span><span class="num">${next}</span>`;
        if (!passed(e.id)) return `<div class="fest">${line}</div>`;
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
const W = 350, H = 150, PL = 40, PR = 8, PT = 12, PB = 28;
let plot = [];
function chart(pts) {
  const all = pts.map(p => p.w), lo = Math.min(...all), hi = Math.max(...all), t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const x = t => t1 === t0 ? (PL + W - PR) / 2 : PL + 6 + (t - t0) / (t1 - t0) * (W - PL - PR - 12);
  const y = w => hi === lo ? (PT + H - PB) / 2 : PT + (hi - w) / (hi - lo) * (H - PT - PB - 22);
  plot = pts.map(p => ({x:x(p.t), y:y(p.w), p}));
  const guides = [...new Set([hi, lo])].map(v => `<line x1="${PL}" x2="${W - PR}" y1="${y(v)}" y2="${y(v)}" stroke="var(--linie)" stroke-width="1"/><text x="0" y="${y(v) + 4}">${kg(v)}</text>`).join('');
  const short = t => new Date(t).toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit'});
  const dates = t1 === t0 ? `<text x="${x(t0)}" y="${H - 6}" text-anchor="middle">${short(t0)}</text>`
    : `<text x="${PL}" y="${H - 6}">${short(t0)}</text><text x="${W - PR}" y="${H - 6}" text-anchor="end">${short(t1)}</text>`;
  const last = plot[plot.length - 1], line = plot.map(q => q.x + ',' + q.y).join(' ');
  return `<svg class="chart" id="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gewichtsverlauf in kg">
    <defs><linearGradient id="flaeche" x2="0" y2="1"><stop stop-color="var(--hof)" stop-opacity=".34"/><stop offset="1" stop-color="var(--hof)" stop-opacity="0"/></linearGradient></defs>${guides}${dates}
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
  const sessions = allSessions(), pts = points(chartEx);
  let graph = '<p class="muted">Nach deinem ersten Training mit dieser Übung erscheint hier der Verlauf.</p>';
  if (pts.length) {
    const first = pts[0], last = pts[pts.length - 1], diff = round(last.w - first.w);
    graph = `<p class="readout" id="readout"><b>${kg(last.w)}<small>kg</small></b>${pts.length < 2 ? fmtDate(last.t) : diff === 0 ? 'unverändert seit ' + fmtDate(first.t) : (diff > 0 ? '+' : '−') + kg(Math.abs(diff)) + ' kg seit ' + fmtDate(first.t)}</p>${chart(pts)}
      <ul class="list tafel">${pts.slice(-3).reverse().map(p => `<li><div>${fmtDate(p.t)}</div><span class="mal">${repsText(p.sets)}</span><span class="num">${kg(p.w)} kg</span></li>`).join('')}</ul>`;
  }
  const opts = ['upper', 'lower'].map(t => `<optgroup label="${DAY[t]}">${PLAN[t].map(id => `<option value="${id}"${id === chartEx ? ' selected' : ''}>${DEF[id].n}</option>`).join('')}</optgroup>`).join('');
  const hist = sessions.slice(-histMax).reverse().map(s => `<details class="past ${s.type}" data-ex="${esc(s.id)}"${openEx.has(s.id) ? ' open' : ''}>
      <summary><span class="art">${DAY[s.type]}</span><em>${fmtDate(s.t)}, ${minutes(s)} Min.</em></summary>
      <ul class="list tafel">${s.ex.map(e => `<li><div>${nameOf(e.id)}</div><span class="mal">${repsText(e.sets)}</span><span class="num">${weightText(e.sets)}</span></li>`).join('')}</ul>
      <button class="ghost" data-a="delete" data-v="${esc(s.id)}">Training löschen</button></details>`).join('');
  const stat = (n, label) => `<div class="stat"><b>${n}</b><span>${label}</span></div>`;
  return head('Übersicht') + `<main id="main" data-view="stats">
    <div class="stats">${stat(thisWeek().length + '/5', 'diese Woche')}${stat(streak(sessions, Date.now()), 'Wochen-Streak')}${stat(sessions.length, sessions.length === 1 ? 'Training' : 'Trainings')}</div>
    <div class="verlauf"><div class="wahlfeld"><select id="exsel" aria-label="Übung wählen">${opts}</select>${ICON.down}</div>${graph}</div>
    <div><h3>Letzte Trainings</h3>${hist || '<p class="muted">Noch keine Trainings gespeichert.</p>'}</div>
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
  const app = $('#app'), old = $('#main'), y = old ? old.scrollTop : 0;
  let day = a ? a.type : (pick || ROT[planPos()]);
  if (view === 'stats') day = PLAN.lower.includes(chartEx) ? 'lower' : 'upper';
  if (view === 'summary') { const rec = allSessions().find(s => s.id === summaryId); if (rec) day = rec.type; }
  document.body.dataset.day = day;
  /* Nur ein eben gemachter Satz flackert an, nicht alle beim Öffnen. */
  const staged = view === 'train' && old && old.dataset.view === 'train';
  if (!staged) actsSeen = Infinity;
  app.innerHTML = VIEWS[view]();
  /* Dieselbe Seite bleibt, wo sie war. Eine andere Übung beginnt oben. */
  const m = $('#main');
  if (m && old && m.dataset.view === old.dataset.view && m.dataset.uebung === old.dataset.uebung) m.scrollTop = y;
  /* Neue Pause: Das Licht im Hauptknopf fliesst sichtbar ab, bevor es sich wieder auflädt. */
  const end = view === 'train' && restOn(a) ? a.rest.end : 0, full = staged && end && end !== restSeen && $('#rest .voll');
  restSeen = end;
  if (full) { full.parentNode.classList.add('laedt'); full.getBoundingClientRect(); }
  paintRest();
}
let restSeen = 0, actsSeen = 0;
