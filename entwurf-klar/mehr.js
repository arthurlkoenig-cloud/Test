  /* Hinter „⋯“ liegt, was man selten braucht. */
  mehr: () => {
    const id = curId(), b = {dataset:{v:id}}, a = S.active.v, last = lastEntry(id), some = a.data[id] && a.data[id].sets.length;
    const zeile = (sign, text) => sign + `<span>${text}</span>`, punkt = (sign, text, fn) => ({label:zeile(sign, text), cls:'taste punkt', fn});
    sheet(`<h2>${DEF[id].n}</h2>${last ? `<p class="muted">Letztes Mal ${weightText(last.sets)}: ${repsText(last.sets)}</p>` : ''}<a class="taste punkt" href="${videoUrl(id)}" target="_blank" rel="noopener">${zeile(ICON.video, 'Video zur Ausführung')}</a>`, [
      punkt(ICON.notiz, memoOf(id) ? 'Notiz ändern' : 'Notiz schreiben', () => ACT.memo(b)),
      ...(S.ex[id].w == null ? [] : [punkt(ICON.training, 'Gewicht ändern', () => ACT.weight(b))]),
      ...(some ? [punkt(ICON.saetze, 'Gemachte Sätze ändern', ACT.saetze)] : []),
      ...(isDone(a, id) ? [] : [punkt(ICON.spaeter, 'Gerät besetzt? Später machen', ACT.later)]),
      {label:'Schliessen'}]);
  },
  saetze: () => sheet('<h2>Welchen Satz ändern?</h2>', [
    ...S.active.v.data[curId()].sets.map((s, i) => ({label:`Satz ${i + 1}: ${s.r == null ? 'nicht geschafft' : many(s.r, 'Wiederholung', 'Wiederholungen')}`, fn:() => ACT.fix({dataset:{v:i}})})),
    {label:'Abbrechen'}]),
