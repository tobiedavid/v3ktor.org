// An independent recount for the Threshold Log tests.
// It shares no code with the app: it reads the food table out of the shipped file and counts in its own way,
// from the list of things a made-up person did. If the app and this file agree, the app's counts are the entries' counts.
'use strict';
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..', '..', 'threshold', 'app', 'index.html');

function loadTable(file) {
  const html = fs.readFileSync(file || APP, 'utf8'), a = html.indexOf('const DATA=['), b = html.indexOf('/* DATA:END */');
  if (a < 0 || b < 0) throw new Error('DATA markers not found');
  const rows = JSON.parse(html.slice(a + 'const DATA='.length, html.lastIndexOf(']', b) + 1)), byId = {};
  for (const r of rows) byId[r[0]] = { id: r[0], en: r[1], fr: r[2], servEn: r[3], servFr: r[4], grp: r[5], tags: r[6] ? r[6].split(' ') : [], grams: r[7], kcal: r[8], prot: r[9], fat: r[10], carb: r[11],
    sugars: r[12] < 0 ? null : r[12], fibre: r[13], lactose: r[14], alcohol: r[15], histFood: r[16] !== -2, hist: r[16] >= 0 ? r[16] : null, micro: r[17], noFigure: r[18] ? r[18].split(' ') : [], carries: r[19] || {} };
  return byId;
}
const MICRO = ['ca', 'fe', 'mg', 'k', 'zn', 'c', 'b1', 'b2', 'b3', 'b6', 'fol', 'b12', 'd', 'vk', 'va', 'mn', 'cu', 'e', 'se'];
const HOUR = 3600e3;
// the kinds of fat and sugar, sodium and selenium: rows of their own, but not compounds in a meal's count of compounds
const NUTRIENTS = ['sat', 'mono', 'poly', 'frs', 'gluc', 'sucr', 'malt', 'gal', 'na', 'se'];
const two = n => (n < 10 ? '0' : '') + n;
const ymd = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
// a day starts at the person's own hour on the wall clock
function dayOf(t, roll) { const d = new Date(t); return ymd(d.getHours() < (roll || 0) ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1) : d); }
function dayPlus(k, n) { const [y, m, d] = k.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); }
function dayBegins(k, roll) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, roll || 0).getTime(); }

// what a number of portions of one food holds. A person's own label foods are passed in the same shape as the table's.
function holds(f, q) {
  const o = { kcal: 0, fat: 0, prot: 0, complex: 0, sugars: 0, lactose: 0, otherSugars: 0, fibre: 0, carbsUnlisted: 0, alcohol: 0, hist: 0, histPortions: 0, histNoFigure: 0, noNumbers: 0, fibreNoFigure: 0, micro: MICRO.map(() => 0), microNoFigure: {}, also: {} };
  if (!f || f.noNumbers) { o.noNumbers = q; return o; }
  const carbLessFibre = Math.max(0, f.carb - f.fibre);
  if (f.sugars === null) { const lac = Math.min(f.lactose || 0, carbLessFibre); o.lactose = lac * q; o.carbsUnlisted = (carbLessFibre - lac) * q; }
  else { const sug = Math.min(f.sugars, carbLessFibre), lac = Math.min(f.lactose || 0, sug); o.sugars = sug * q; o.lactose = lac * q; o.otherSugars = (sug - lac) * q; o.complex = (carbLessFibre - sug) * q; }
  o.kcal = f.kcal * q; o.fat = f.fat * q; o.prot = f.prot * q; o.fibre = f.fibre * q; o.alcohol = (f.alcohol || 0) * q;
  if (f.histFood) { o.histPortions = q; if (f.hist === null || f.hist === undefined) o.histNoFigure = q; else o.hist = f.hist * q; }
  if (f.micro) o.micro = f.micro.map(v => v * q);
  for (const k of Object.keys(f.carries || {})) o.also[k] = f.carries[k] * q;      // caffeine, theobromine and nitrate in mg; the rest in portions
  for (const k of f.noFigure || []) { if (k === 'fib') o.fibreNoFigure = q; else o.microNoFigure[k] = q; }
  return o;
}
function plus(a, b) { for (const k of Object.keys(b)) { if (k === 'also') { for (const j of Object.keys(b.also)) a.also[j] = (a.also[j] || 0) + b.also[j]; } else if (k === 'micro') a.micro = a.micro.map((v, i) => v + b.micro[i]); else if (k === 'microNoFigure') { for (const j of Object.keys(b.microNoFigure)) a.microNoFigure[j] = (a.microNoFigure[j] || 0) + b.microNoFigure[j]; } else a[k] += b[k]; } return a; }
const nothing = () => holds({ kcal: 0, fat: 0, prot: 0, carb: 0, sugars: 0, fibre: 0, lactose: 0 }, 0);

const BARS = { fat: 'fat', cplx: 'complex', sug: 'sugars', lact: 'lactose', fib: 'fibre', hist: 'hist', alc: 'alcohol', histN: 'histPortions' };   // anything else is read from what the food carries
function canRead(am, bar) {
  if (am.noNumbers > 0) return false;
  if ((bar === 'cplx' || bar === 'sug') && am.carbsUnlisted > 2) return false;
  if (bar === 'hist' && am.histNoFigure > 0) return false;
  if (bar === 'fib' && am.fibreNoFigure > 0) return false;
  if (am.microNoFigure[bar] > 0) return false;      // a food that holds it with no figure: a caffeine pill, sugars whose kinds aren't listed, polyols not split
  return true;
}

// entries: [{k:'meal', t, items:[{food, q}]}, {k:'fx', t, c}, {k:'none', d}]   (food = a record in the shape above)
function recount(entries, roll, now) {
  const days = {}, day = k => days[k] || (days[k] = { k, meals: [], fx: [], said: [], none: false, total: nothing() });
  for (const e of entries.slice().sort((a, b) => a.t - b.t)) {
    if (e.k === 'meal') { const am = nothing(); for (const it of e.items) plus(am, holds(it.food, it.q)); const d = day(dayOf(e.t, roll)); d.meals.push({ t: e.t, items: e.items, am }); plus(d.total, am); }
    else if (e.k === 'fx') { const said = dayOf(e.t, roll); day(e.c === 'sleep' ? dayPlus(said, -1) : said).fx.push(e); day(said).said.push(e); }   // poor sleep belongs to the night before
    else if (e.k === 'none') day(e.d).none = true;
  }
  const keys = Object.keys(days).sort();
  for (const k of keys) days[k].complete = days[k].meals.length > 0 && (days[k].fx.length > 0 || days[k].none);
  const allFx = entries.filter(e => e.k === 'fx');

  // A day is read with its own effects, that night's and the next day's. So it is read once the day after it is over (the start of the day two later has come).
  const over = k => dayBegins(dayPlus(k, 2), roll) <= now;
  // Something is reported for the day after: an effect that belongs to it, an effect entered on it, or a tap on "No effects today".
  // When there is nothing, a day with no effect of its own is not settled, and it is not counted.
  const answered = k => { const next = days[dayPlus(k, 1)]; return !!next && (next.fx.length > 0 || next.said.length > 0 || next.none); };
  // pick: the effects that count. Empty means any effect.
  // together: with several effects picked, all of them have to be there. Otherwise any one is enough.
  // hours: after a meal, how many hours count. It is the person's own setting on the slider, 4 unless they moved it.
  // how many different compounds an amount holds: alcohol, histamine food, and each of the others the table names (caffeine among them), once each
  const compounds = am => (am.alcohol > 0.005 ? 1 : 0) + (am.histPortions > 0 ? 1 : 0) + Object.keys(am.also).filter(k => !NUTRIENTS.includes(k) && am.also[k] > 0.005).length;
  function units(bar, mode, pick, together, hours) { const span = (hours || 4) * HOUR;
    const out = [], field = BARS[bar], amt = am => field ? am[field] : (am.also[bar] || 0), keep = fx => { if (!pick || !pick.length) return fx; const f = fx.filter(c => pick.includes(c)); return together && !pick.every(c => f.includes(c)) ? [] : f; }; let left = 0;
    for (const k of keys) { const d = days[k]; if (!d.complete) continue;
      if (mode === 'meal') { for (const m of d.meals) { if (!canRead(m.am, bar)) { left++; continue; }
          const fx = keep(allFx.filter(e => e.c !== 'sleep' && e.t >= m.t && e.t <= m.t + span).map(e => e.c));
          if (m.t + span > now && !fx.length) continue;      // its hours are not over and nothing is reported after it yet: its side is not settled
          out.push({ x: amt(m.am), alc: m.am.alcohol, held: compounds(m.am), fx, meal: m }); } }
      else { if (!over(k)) continue; if (!canRead(d.total, bar)) { left++; continue; }
        const next = days[dayPlus(k, 1)], fx = keep(d.fx.map(e => e.c).concat(next ? next.fx.filter(e => e.c !== 'sleep').map(e => e.c) : []));
        if (!answered(k) && !fx.length) continue;      // nothing reported for the day after, and no picked effect here: not settled
        out.push({ x: amt(d.total), alc: d.total.alcohol, held: compounds(d.total), fx, day: k }); } }
    // amounts closer than a thousandth of the highest (to a power of ten) are the same amount: 0.1 g when the highest is 22 g
    const top = out.reduce((m, x) => x.x > m ? x.x : m, 0);
    if (top > 0.005) { const step = Math.pow(10, Math.ceil(Math.log10(top / 1000))); for (const x of out) x.x = Math.round(x.x / step) * step; }
    return { list: out, left };
  }
  function cells(bar, mode, pick, all, hours) {
    const u = units(bar, mode, pick, all, hours), tally = () => ({ n: 0, k: 0, fx: {} }), add = (c, x) => { c.n++; if (x.fx.length) { c.k++; for (const f of new Set(x.fx)) c.fx[f] = (c.fx[f] || 0) + 1; } };
    const zero = tally(), some = u.list.filter(x => x.x > 0.005); for (const x of u.list) if (!(x.x > 0.005)) add(zero, x);
    if (!some.length) return { zero, steps: [], width: 0, top: 0, left: u.left, n: u.list.length };
    const max = Math.max(...some.map(x => x.x)), nice = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
    const width = nice.find(w => w * 8 >= max - 1e-9) || Math.ceil(max / 8), count = Math.max(1, Math.min(8, Math.ceil(max / width - 1e-9))), steps = Array.from({ length: count }, tally);
    for (const x of some) add(steps[Math.min(count - 1, Math.floor(x.x / width + 1e-9))], x);
    return { zero, steps, width, top: count * width, left: u.left, n: u.list.length };
  }
  // the two sides of one line: the meals or days the picked effects were reported for, and all the others. Nothing is averaged.
  function sides(bar, mode, pick, all, hours) {
    const u = units(bar, mode, pick, all, hours), side = () => ({ n: 0, ate: 0, lo: null, hi: null }), hit = side(), rest = side();
    for (const x of u.list) { const s = x.fx.length ? hit : rest; s.n++; if (x.x > 0.005) s.ate++; if (s.lo === null || x.x < s.lo) s.lo = x.x; if (s.hi === null || x.x > s.hi) s.hi = x.x; }
    return { hit, rest, left: u.left };
  }
  // the mark of one line, counted the slow way: try every amount but the lowest, read it both ways (the meals with the effect from the mark up and the
  // others under it, or the reverse), count who is on the wrong side, and keep the lowest of the best, upward before downward.
  // up and under: how many with the effect, and how many without, are on their own side of the mark. It has to do better than a mark at either end, which leaves one whole side wrong.
  function split(bar, mode, pick, all, hours) { return markOf(units(bar, mode, pick, all, hours).list.map(x => ({ x: x.x > 0.005 ? x.x : 0, hit: x.fx.length > 0 }))); }
  function markOf(list) { const hits = list.filter(u => u.hit), rest = list.filter(u => !u.hit);
    const out = { at: null, dir: null, up: 0, under: 0, nHit: hits.length, nRest: rest.length, n: list.length, wrong: Math.min(hits.length, rest.length) }; if (!hits.length || !rest.length) return out;
    for (const c of [...new Set(list.map(u => u.x))].sort((a, b) => a - b).slice(1)) { const up = hits.filter(u => u.x >= c).length, under = rest.filter(u => u.x < c).length, wrong = hits.length - up + rest.length - under;
      if (wrong < out.wrong) Object.assign(out, { at: c, dir: 'up', up, under, wrong });
      const low = hits.filter(u => u.x < c).length, high = rest.filter(u => u.x >= c).length, other = hits.length - low + rest.length - high;      // read downward
      if (other < out.wrong) Object.assign(out, { at: c, dir: 'down', up: low, under: high, wrong: other }); }
    return out;
  }
  // the record of a mark, counted the slow way. Every meal (or day) is taken in the order it happened. The mark is drawn afresh from the earlier
  // ones whose own reading was over by then: a meal whose hours had ended before this meal began, a day two days back or more (a day is read
  // with the day after it, so the day just before shares its effects with this one). The new one is put on the side that mark points to, where
  // the effect is expected, or on the other side. Nothing is placed until the earlier ones hold 3 with the effect, 3 without, and a mark.
  function record(bar, mode, pick, all, hours) { const span = (hours || 4) * HOUR;
    const list = units(bar, mode, pick, all, hours).list.map(x => ({ x: x.x > 0.005 ? x.x : 0, hit: x.fx.length > 0, t: x.meal ? x.meal.t : null, day: x.day || null }));
    const out = { placed: 0, onSide: 0, onSideWith: 0, other: 0, otherWith: 0 };
    for (const e of list) { const earlier = list.filter(o => mode === 'meal' ? o.t + span <= e.t : o.day <= dayPlus(e.day, -2));
      if (earlier.filter(o => o.hit).length < 3 || earlier.filter(o => !o.hit).length < 3) continue;
      const m = markOf(earlier); if (m.at === null) continue;
      const expected = m.dir === 'up' ? e.x >= m.at : e.x < m.at;
      out.placed++; if (expected) { out.onSide++; if (e.hit) out.onSideWith++; } else { out.other++; if (e.hit) out.otherWith++; } }
    return out; }
  // eaten together: 3 or more portions of the aged and fermented foods, and alcohol with one of them
  function together(mode, pick, all, hours) {
    const o = { nHit: 0, nRest: 0, three: { hit: 0, rest: 0 }, both: { hit: 0, rest: 0 }, many: { hit: 0, rest: 0 } };
    for (const x of units('histN', mode, pick, all, hours).list) { const k = x.fx.length ? 'hit' : 'rest'; if (k === 'hit') o.nHit++; else o.nRest++; if (x.x >= 3) o.three[k]++; if (x.x > 0 && x.alc > 0.005) o.both[k]++; if (x.held >= 5) o.many[k]++; }
    return o;
  }
  // Nutrition and Home: what went in and what was reported, over a period that ends today
  function period(per) {
    const am = nothing(); let meals = 0, mealDays = 0, fx = [];
    const n = { today: 1, week: 7, month: 30 }[per], T = dayOf(now, roll);
    for (let i = 0; i < n; i++) { const d = days[dayPlus(T, -i)]; if (!d) continue; if (d.meals.length) { plus(am, d.total); meals += d.meals.length; mealDays++; } fx = fx.concat(d.said); }
    const by = {}; for (const e of fx) by[e.c] = (by[e.c] || 0) + 1;
    return { am, meals, mealDays, effects: fx.length, by };
  }
  // Home: today's meals and effects, in the order they happened
  function todayList() { const d = days[dayOf(now, roll)]; return d ? d.meals.map(m => ['meal', m.t]).concat(d.said.map(e => ['fx', e.t])).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? 1 : -1)) : []; }
  // an effect, opened: the meals in the hours before it, the nearest first. Poor sleep is counted with the day before: that day's meals, in order.
  const allMeals = keys.reduce((a, k) => a.concat(days[k].meals), []).sort((a, b) => a.t - b.t);
  function before(e, hours) {
    if (e.c === 'sleep') { const d = days[dayPlus(dayOf(e.t, roll), -1)]; return d ? d.meals.filter(m => m.t <= e.t).map(m => m.t) : []; }
    return allMeals.filter(m => m.t <= e.t && m.t >= e.t - hours * HOUR).map(m => m.t).reverse();
  }
  // and the earlier meals of the same day that fall outside those hours
  function outside(e, hours) { if (e.c === 'sleep') return []; const k = dayOf(e.t, roll); return allMeals.filter(m => m.t < e.t - hours * HOUR && dayOf(m.t, roll) === k).map(m => m.t); }
  // one food: the complete days it was eaten on, by the amount eaten that day
  function oneFood(same, onList) {
    const rows = {}, without = { n: 0, fx: {} }; let times = 0, clean = 0, waiting = 0;
    for (const k of keys) { const d = days[k]; if (!d.complete) continue; let q = 0, first = null, othersOnList = true;
      for (const m of d.meals) for (const it of m.items) { if (same(it.food)) { q += it.q; if (first === null || m.t < first) first = m.t; } else if (onList && !onList(it.food)) othersOnList = false; }
      if (!over(k)) { if (q) waiting++; continue; }      // the day after it is not over: not read yet
      const next = days[dayPlus(k, 1)], carried = next ? next.fx.filter(e => e.c !== 'sleep').map(e => e.c) : [];
      // a day without the food is read over the same span as a day with it: that day, that night and the next day
      if (!answered(k) && !d.fx.length) { if (q) waiting++; continue; }      // nothing reported for the day after, and no effect here: not settled
      if (!q) { without.n++; for (const c of new Set(d.fx.map(e => e.c).concat(carried))) without.fx[c] = (without.fx[c] || 0) + 1; continue; }
      times++; if (othersOnList) clean++;
      const r = rows[q] || (rows[q] = { q, n: 0, k: 0, same: {}, night: {}, next: {}, any: {} }); r.n++; const seen = new Set(), put = (o, c) => { o[c] = (o[c] || 0) + 1; seen.add(c); };
      for (const c of new Set(d.fx.filter(e => e.c !== 'sleep' && e.t >= first).map(e => e.c))) put(r.same, c);
      if (d.fx.some(e => e.c === 'sleep')) put(r.night, 'sleep');
      for (const c of new Set(carried)) put(r.next, c);
      if (seen.size) r.k++; for (const c of seen) r.any[c] = (r.any[c] || 0) + 1; }
    return { times, clean, rows: Object.values(rows).sort((a, b) => a.q - b.q), without, waiting };
  }
  return { days, keys, complete: keys.filter(k => days[k].complete).length, cells, sides, split, record, together, period, todayList, before, outside, effects: allFx.slice().sort((a, b) => a.t - b.t), oneFood };
}

// the word a record earns, worked out from the two shares themselves: their gap, set against the spread two shares of that size have when
// both sides are drawn from one common share (the engine does it in whole numbers; this is the same rule written the other way round)
//   yes: Suspect. lean: Possible suspect. no: Nothing points to it so far. early: Too early to tell.
function word(r) { const least = Math.min(r.onSide, r.other); if (!least) return 'early';
  const share = (r.onSideWith + r.otherWith) / r.placed, spread = Math.sqrt(share * (1 - share) * (1 / r.onSide + 1 / r.other)), gap = spread > 0 ? (r.onSideWith / r.onSide - r.otherWith / r.other) / spread : 0;
  if (least >= 8 && gap >= 4.5) return 'yes';
  if (least >= 5 && gap >= 3.5) return 'lean';
  if (r.placed >= 20 && least >= 5 && gap < 1) return 'no';
  return 'early'; }

module.exports = { loadTable, holds, plus, nothing, recount, word, dayOf, dayPlus, dayBegins, MICRO, APP };
