// Threshold Log: the word beside a row ("Suspect", "Possible suspect"), held to chance and to a planted rule.
// The two made-up people's six weeks of eating are kept as they are, and only the effects are dealt again, thousands of times:
//   chance   effects that have nothing to do with the food. A word that shows there is a false lead, so it has to be rare.
//   planted  an effect that does follow the amount of one thing. The word has to find it in a reasonable time.
// Everything is worked out by the shipped app's own rules (TLE.split, TLE.record, TLE.standing), in the browser. The dealing is done on
// each row's entries directly, which is fast; a few deals are also played through the app's own index, as real entries, to show that
// both ways give the same rows, the same records and the same words.
// Every draw comes from a seeded generator: each run deals the same logs, so the figures below do not move unless the rules do.
//   node tests/threshold/chance.test.js            (needs Playwright with Chromium)
//   node tests/threshold/chance.test.js --table    also prints every measured figure
'use strict';
const { ZONE } = require('../lib/zone.js');
const path = require('path'), { chromium } = require('playwright');
const { serve } = require('../lib/serve.js'), O = require('./oracle.js'), P = require('./people.js'), { build } = require('./state.js');
const ROOT = path.join(__dirname, '..', '..'), KEY = 'v3k.threshold.v1', TABLE = process.argv.includes('--table');

let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail ? '\n     ' + detail : '')); } }
const pct = x => (100 * x).toFixed(1) + '%';

// What the words are held to. The bars themselves are the engine's (TLE.REC); these are the most a false lead may show, and the least a real one must.
// Each log is looked at every week from the second (every two weeks over twelve), and a word on any row at any look counts.
const LIMIT = {
  chance: { suspect: 0.01, possible: 0.05 },       // effects at random: "Suspect" in at most 1 log in 100, "Possible suspect" or more in at most 5 (measured: 0 in 1,000, and 3.6 in 100 at most)
  late: { suspect: 0.02, possible: 0.15 },         // effects that never come in the morning: at most 2 in 100, and 15 in 100 (measured: 1.0 and 12.4 at most). The word cannot tell a food from the hour it is eaten at.
  strongPossibleBy4: 0.90, strongSuspectBy6: 0.90,    // an effect after 8 in 10 of the meals with the most histamine, 1 in 10 of the others
  fairPossibleBy6: 0.60, fairSuspectBy12: 0.80,       // 6 in 10 against 1 in 10
};

// ---- runs in the page: TLE is the shipped app's rule set, food() its food table, S its saved data ----
function inPage(o) {
  const H = 36e5, DAY = 24 * H, E = TLE, roll = S.roll || 0;
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pois = (r, l) => { let k = 0, p = Math.exp(-l), s = p; const u = r(); while (u > s && k < 50) { k++; p *= l / k; s += p; } return k; };
  const meals = S.ev.filter(e => e.k === 'meal').sort((a, b) => a.t - b.t), days = [...new Set(meals.map(m => E.dayKey(m.t, roll)))].sort(), last = days[days.length - 1];
  const noon0 = k => E.dayStart(k, 0);                       // midnight on the clock, whatever hour the person's day starts at
  const start = E.dayStart(days[0], roll), NOW = E.dayStart(E.keyAdd(last, 6), roll);
  // the entries of every row, as the app's index builds them when every day is complete: only the amounts and the times matter here
  const SPAN = []; for (let d = -1; d <= 43; d++) SPAN.push(E.keyAdd(days[0], d));             // every day of the six weeks, the ones with no meal too
  const closed = meals.concat(SPAN.map((k, i) => ({ id: 'cn' + i, k: 'none', d: k, t: noon0(k) + 20 * H })));
  const I0 = E.index({ ev: closed, roll, twin: 4 }, food, NOW), W = I0.win || E.WIN, ROWS = { meal: {}, day: {} };
  for (const [, ks] of E.FAMS) for (const b of ks) for (const mode of ['meal', 'day']) { const B = E.bar(I0, b, mode, null, false); if (B.units.some(u => u.x > E.ZEPS)) ROWS[mode][b] = B.units.map(u => ({ id: u.id, t: mode === 'meal' ? u.t : E.dayStart(u.id, roll), x: u.x })); }
  // a deal of chance. Over a day: each day has an effect or not, `rate` being the share of days that do. After a meal: `rate` effects a day
  // on average, each at a random time between 7 a.m. and 11 p.m. `late` moves those hours to 11 a.m. to 3 a.m.: effects that never come in the
  // morning, whatever was eaten. That is not pure chance (breakfast foods are then never followed by an effect), and it is the hardest case here.
  function deal(seed, mode, rate, weeks, late) { const r = rng(seed), on = {}, ev = [], from = late ? 11 : 7;
    for (let d = -1; d <= weeks * 7 + 1; d++) { const k = E.keyAdd(days[0], d); if (mode === 'day') { on[k] = r() < rate; if (on[k]) ev.push({ k, t: noon0(k) + 12 * H }); } else { const n = pois(r, rate); on[k] = n > 0; for (let i = 0; i < n; i++) ev.push({ k, t: noon0(k) + (from + 16 * r()) * H }); } }
    ev.sort((a, b) => a.t - b.t); return { on, ev }; }
  // ...read on a row's entries directly: a day has the effect if it or the day after does; a meal, if an effect falls in its hours
  const hitOf = (D, mode) => mode === 'day' ? u => D.on[u.id] || D.on[E.keyAdd(u.id, 1)] : u => { for (const e of D.ev) { if (e.t > u.t + W) break; if (e.t >= u.t) return true; } return false; };
  // twelve weeks: the same six weeks of eating, twice over
  function laid(mode, weeks) { const reps = Math.ceil(weeks / 6), out = {}; for (const b of Object.keys(ROWS[mode])) { out[b] = []; for (let k = 0; k < reps; k++) for (const u of ROWS[mode][b]) out[b].push({ id: mode === 'day' ? E.keyAdd(u.id, 42 * k) : u.id + '+' + k, t: u.t + 42 * DAY * k, x: u.x }); } return out; }
  // the words of a log at each look: for every row with a mark by then (the tab shows a word only beside a mark), its record and its word
  function words(R, mode, hit, looks, only) { const out = [];
    for (const wk of looks) { const end = start + wk * 7 * DAY, L = [];
      for (const b of Object.keys(R)) { if (only && b !== only) continue; const units = []; for (const u of R[b]) if (u.t < end) units.push({ id: u.id, t: mode === 'meal' ? u.t : undefined, x: u.x, fx: hit(u) ? ['x'] : [] });
        if (E.split(units).at == null) continue; L.push(E.standing(E.record(units, mode, W))); }
      out.push(L); }
    return out; }

  if (o.what === 'chance') { const R = laid(o.mode, o.weeks), looks = []; for (let w = 2; w <= o.weeks; w += o.weeks > 6 ? 2 : 1) looks.push(w); const res = {};
    for (const rate of o.rates) { let sus = 0, pos = 0, marked = 0, rowsYes = 0, rowsLean = 0;
      for (let i = 0; i < o.runs; i++) { const D = deal(o.seed + 7919 * i + Math.round(rate * 1000), o.mode, rate, o.weeks, o.late), memo = {}, h = hitOf(D, o.mode), Wd = words(R, o.mode, u => (u.id in memo ? memo[u.id] : (memo[u.id] = h(u))), looks);
        if (Wd.some(L => L.includes('yes'))) sus++; if (Wd.some(L => L.includes('yes') || L.includes('lean'))) pos++;
        const end = Wd[Wd.length - 1]; marked += end.length; rowsYes += end.filter(x => x === 'yes').length; rowsLean += end.filter(x => x === 'lean').length; }
      res[rate] = { sus: sus / o.runs, pos: pos / o.runs, marked: marked / o.runs, rowYes: marked ? rowsYes / marked : 0, rowLean: marked ? rowsLean / marked : 0 }; }
    return res; }

  if (o.what === 'planted') { const R = laid('meal', o.weeks), U = R.hist, xs = U.map(u => u.x).filter(x => x > E.ZEPS).sort((a, b) => a - b), cut = xs[Math.floor(xs.length / 2)], looks = []; for (let w = 2; w <= o.weeks; w += o.weeks > 6 ? 2 : 1) looks.push(w);
    const by = looks.map(() => ({ pos: 0, sus: 0 }));
    for (let i = 0; i < o.runs; i++) { const r = rng(o.seed + 31 * i), own = {}; for (const u of U) own[u.id] = r() < (u.x >= cut ? o.high : o.low);
      const Wd = words(R, 'meal', u => own[u.id], looks, 'hist'); Wd.forEach((L, j) => { if (L[0] === 'yes') by[j].sus++; if (L[0] === 'yes' || L[0] === 'lean') by[j].pos++; }); }
    return { cut, share: U.filter(u => u.x >= cut).length / U.length, looks, by: by.map(x => ({ pos: x.pos / o.runs, sus: x.sus / o.runs })) }; }

  // a deal played through the app's own index, as entries a person could have made: effects, and a "No effects today" tap on every other day
  if (o.what === 'through') { const out = [];
    for (let i = 0; i < o.runs; i++) for (const mode of ['meal', 'day']) { const rate = mode === 'day' ? 0.3 : 2, D = deal(o.seed + 104729 * i, mode, rate, 6), ev = meals.slice(); let n = 0;
      for (const e of D.ev) ev.push({ id: 'dx' + (++n), k: 'fx', t: e.t, c: 'gut' });
      for (const k of SPAN) if (!D.on[k]) ev.push({ id: 'dn' + (++n), k: 'none', d: k, t: noon0(k) + 20 * H });
      const viaApp = E.rows(E.index({ ev, roll, twin: 4 }, food, NOW), mode, null, false).filter(r => r.any).map(r => [r.b, r.s.at, r.st, r.rec]).sort((a, b) => a[0] < b[0] ? -1 : 1);
      const h = hitOf(D, mode), direct = Object.keys(ROWS[mode]).map(b => { const units = ROWS[mode][b].map(u => ({ id: u.id, t: mode === 'meal' ? u.t : undefined, x: u.x, fx: h(u) ? ['x'] : [] })), s = E.split(units); return [b, s.at, s.at == null ? null : E.standing(E.record(units, mode, W)), s.at == null ? null : E.record(units, mode, W)]; }).sort((a, b) => a[0] < b[0] ? -1 : 1);
      out.push({ mode, rows: viaApp.length, marked: viaApp.filter(r => r[1] != null).length, same: JSON.stringify(viaApp) === JSON.stringify(direct) }); }
    return out; }
}

(async () => {
  const table = O.loadTable(), srv = await serve(ROOT), browser = await chromium.launch(), people = { steady: P.steady(), varied: P.varied(table) }, lines = [];
  try {
    for (const who of ['steady', 'varied']) { const person = people[who], B = build(person, table, 'en');
      const ctx = await browser.newContext({ timezoneId: ZONE, locale: 'en-CA', serviceWorkers: 'block' }), page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
      await page.clock.setFixedTime(person.now);
      await page.addInitScript(([k, s]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, s); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(B.state)]);
      await page.goto(srv.url + '/threshold/app/'); await page.waitForSelector('#topbar .in');
      const run = o => page.evaluate(inPage, o);

      // the fast dealing and the app's own index agree, row for row
      { const T = await run({ what: 'through', runs: 4, seed: 20261214 });
        ok(`[${who}] a deal played through the app's own index gives the same rows, records and words as the same deal read on the entries directly (${T.length} deals)`, T.every(x => x.same) && T.some(x => x.marked > 0), JSON.stringify(T)); }

      // chance
      for (const [mode, rates, late] of [['day', [0.15, 0.3, 0.5]], ['meal', [0.5, 1, 2]], ['meal', [0.5, 1, 2], true]]) for (const [weeks, runs] of [[6, 1000], [12, 500]]) {
        const res = await run({ what: 'chance', mode, rates, weeks, runs, late: !!late, seed: 900001 }), worst = k => Math.max(...rates.map(r => res[r][k])), tag = `[${who}] ${late ? 'effects that never come in the morning' : 'chance'}, ${mode === 'day' ? 'over a day' : 'after a meal'}, ${weeks} weeks, ${runs} logs for each of 3 effect rates`;
        const lim = LIMIT[late ? 'late' : 'chance'];
        ok(`${tag}: "Suspect" shows on a row, at any look, in at most ${pct(lim.suspect)} of logs`, worst('sus') <= lim.suspect, 'measured ' + rates.map(r => pct(res[r].sus)).join(', '));
        ok(`${tag}: "Possible suspect" or more in at most ${pct(lim.possible)}`, worst('pos') <= lim.possible, 'measured ' + rates.map(r => pct(res[r].pos)).join(', '));
        for (const r of rates) lines.push(`  ${who.padEnd(7)} ${mode.padEnd(5)} ${String(weeks).padStart(2)} wk  ${mode === 'day' ? 'effect on ' + pct(r).padStart(6) + ' of days' : String(r).padStart(3) + (late ? ' a day, 11 to 3 h  ' : ' effects a day    ')}  Suspect ${pct(res[r].sus).padStart(5)}   Possible or more ${pct(res[r].pos).padStart(5)}   rows with a mark at the end ${res[r].marked.toFixed(1).padStart(4)}`); }

      // a planted rule, on the person who eats histamine foods
      if (who === 'varied') for (const [name, high, low, weeks, need] of [['strong', 0.8, 0.1, 6, [['pos', 4, LIMIT.strongPossibleBy4], ['sus', 6, LIMIT.strongSuspectBy6]]], ['fair', 0.6, 0.1, 12, [['pos', 6, LIMIT.fairPossibleBy6], ['sus', 12, LIMIT.fairSuspectBy12]]]]) {
        const res = await run({ what: 'planted', high, low, weeks, runs: 300, seed: 40009 + Math.round(high * 100) });
        for (const [k, wk, least] of need) { const got = res.by[res.looks.indexOf(wk)][k];
          ok(`[${who}] a ${name} rule (an effect after ${high * 10} in 10 of the meals with the most histamine, ${low * 10} in 10 of the others): the row reads ${k === 'sus' ? '"Suspect"' : '"Possible suspect" or more'} by week ${wk} in at least ${pct(least)} of 300 logs`, got >= least, 'measured ' + pct(got)); }
        lines.push(`  planted, ${name} (${high} against ${low}; ${pct(res.share)} of meals at ${res.cut} mg or more): ` + res.looks.map((w, j) => `wk ${w}: possible+ ${pct(res.by[j].pos)}, suspect ${pct(res.by[j].sus)}`).join(' | ')); }
      ok(`[${who}] no error in the page`, errors.length === 0, errors.join(' | ')); await ctx.close(); }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  if (TABLE || fail) console.log(lines.join('\n'));
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `chance: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
