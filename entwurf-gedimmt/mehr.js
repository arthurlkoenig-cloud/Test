  /* Hinter „⋯“ liegt, was man selten braucht. */
  mehr: () => {
    const id = curId(), b = {dataset:{v:id}}, a = S.active.v, last = lastEntry(id), some = a.data[id] && a.data[id].sets.length;
    sheet(`<h2>${DEF[id].n}</h2>${last ? `<p class="muted">Letztes Mal ${weightText(last.sets)}: ${repsText(last.sets)}</p>` : ''}<a class="taste" href="${videoUrl(id)}" target="_blank" rel="noopener">Video zur Ausführung</a>`, [
      {label:memoOf(id) ? 'Notiz ändern' : 'Notiz schreiben', fn:() => ACT.memo(b)},
      ...(S.ex[id].w == null ? [] : [{label:'Gewicht ändern', fn:() => ACT.weight(b)}]),
      ...(some ? [{label:'Gemachte Sätze ändern', fn:ACT.saetze}] : []),
      ...(isDone(a, id) ? [] : [{label:'Gerät besetzt? Später machen', fn:ACT.later}]),
      {label:'Schliessen'}]);
  },
  saetze: () => sheet('<h2>Welchen Satz ändern?</h2>', [
    ...S.active.v.data[curId()].sets.map((s, i) => ({label:`Satz ${i + 1}: ${s.r == null ? 'nicht geschafft' : many(s.r, 'Wiederholung', 'Wiederholungen')}`, fn:() => ACT.fix({dataset:{v:i}})})),
    {label:'Abbrechen'}]),
