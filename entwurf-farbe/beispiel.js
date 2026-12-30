/* ---------- Vorschau: erfundene Beispieldaten ---------- */
/* Sechs Wochen Training, gerechnet mit den echten Regeln der App. Beim Öffnen ist immer Donnerstag, 17:40 Uhr, damit die Woche halb voll ist. */
function seedDemo() {
  const real = Date.now, day = 86400000, at = new Date(real());
  at.setDate(at.getDate() - (at.getDay() + 6) % 7); at.setHours(17, 40, 0, 0);
  const monday = at.getTime(), shift = monday + 3 * day - real();
  const start = {incline:[32.5, 7], lat:[40, 9], ohp:[22.5, 7], lateral:[7, 11], pec:[35, 11], triceps:[17.5, 12], dbcurl:[9, 12], reverse:[30, 12],
    legpress:[100, 9], backext:[40, 11], legext:[37.5, 13], legcurl:[32.5, 11], row:[42.5, 9], calf:[60, 10], abs:[35, 12]};
  const missed = {'5-1-legpress':2, '4-2-incline':1, '3-0-lat':2, '2-3-legcurl':3, '1-4-lateral':3, '0-0-lat':2, '0-1-calf':3};
  for (const id in start) Object.assign(S.ex[id], {w:start[id][0], reps:start[id][1]});
  for (let week = 5; week >= 0; week--) [0, 1, 3, 4, 5].forEach((d, i) => {
    if (!week && i > 1) return;
    const type = ROT[i], t = monday + (d - 7 * week) * day + ((week * 7 + i * 5) % 6) * 420000, ex = [];
    for (const id of PLAN[type]) {
      const c = S.ex[id], short = missed[`${week}-${i}-${id}`];
      const sets = Array.from({length:c.sets}, (_, k) => k === c.sets - 1 && short ? {r:c.reps - short, ok:false, w:c.w, goal:c.reps} : {r:c.reps, ok:true, w:c.w, goal:c.reps});
      ex.push(grade(id, {sets, failed:!!short}));
    }
    putSession({id:'b' + week + i, t, e:t + (52 + (week * 3 + i * 4) % 11) * 60000, type, ex, u:t});
  });
  S.ptr.v = 2;
  S.memo.incline = {v:'Sitz 4, Lehne auf 30°', u:1};
  S.memo.legpress = {v:'Schlitten Stufe 3, Füsse schulterbreit', u:1};
  Date.now = () => real() + shift;
}
seedDemo();

