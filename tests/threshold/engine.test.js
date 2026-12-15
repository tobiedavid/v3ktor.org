// Threshold Log: one test (or more) for each reading rule. Runs on plain Node, no packages:  node tests/threshold/engine.test.js
// The rules are read out of the shipped app file, between its ENGINE markers, so what is tested is what people open.
const fs = require('fs'), path = require('path'), vm = require('vm');
const file = process.env.TL_ENGINE || path.join(__dirname, '..', '..', 'threshold', 'app', 'index.html');
let src = fs.readFileSync(file, 'utf8');
if (file.endsWith('.html')) { const a = src.indexOf('/* ENGINE:START */'), b = src.indexOf('/* ENGINE:END */'); if (a < 0 || b < 0) throw new Error('ENGINE markers not found in ' + file); src = src.slice(a, b); }
const box = { module: { exports: {} } }; vm.runInNewContext(src + '\n;module.exports=TLE;', box); const E = box.module.exports;

let pass = 0, fail = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) pass++; else { fail++; console.log('FAIL ' + name + '\n   got  ' + g + '\n   want ' + w); } };
const near = (name, got, want, tol) => { if (Math.abs(got - want) <= (tol || 1e-6)) pass++; else { fail++; console.log('FAIL ' + name + ': got ' + got + ', want ' + want); } };

// a small food table: per serving
const F = {
  steak:  { kcal: 250, prot: 30, fat: 14, carb: 0,  sug: 0,    fib: 0, lact: 0, alc: 0, b: [] },
  rice:   { kcal: 200, prot: 4,  fat: 0,  carb: 45, sug: 0.1,  fib: 1, lact: 0, alc: 0, b: [] },
  milk:   { kcal: 130, prot: 8,  fat: 5,  carb: 12, sug: 12,   fib: 0, lact: 12, alc: 0, b: ['dairy'] },
  icecr:  { kcal: 145, prot: 2,  fat: 8,  carb: 17, sug: 15,   fib: 0.5, lact: 4, alc: 0, b: ['dairy', 'sugar'] },
  donut:  { kcal: 200, prot: 2,  fat: 10, carb: 25, sug: null, fib: 1, lact: 0, alc: 0, b: ['sugar'] },          // sugars not listed
  gouda:  { kcal: 107, prot: 7,  fat: 8,  carb: 1,  sug: 1,    fib: 0, lact: 0, alc: 0, h: true, hist: 1.35, b: ['dairy', 'hist'] },
  pizza:  { kcal: 300, prot: 12, fat: 12, carb: 33, sug: 3,    fib: 2, lact: 1, alc: 0, h: true, hist: null, b: ['hist'] },   // a histamine food with no figure
  husk:   { kcal: 0, prot: 0, fat: 0, carb: 0, sug: 0, fib: 0, lact: 0, alc: 0, b: ['fibre', 'sup'], x: ['fib'] },     // fibre: no figure, brands vary
  typed:  { none: true },                                                                                           // a food with no numbers
};
const food = k => F[k];
const T = (d, hm) => { const [y, mo, da] = d.split('-').map(Number), [h, mi] = hm.split(':').map(Number); return new Date(y, mo - 1, da, h, mi).getTime(); };
let n = 0; const meal = (d, hm, items) => ({ id: 'm' + (++n), k: 'meal', t: T(d, hm), items: items.map(([key, q]) => ({ key, q })) });
const fx = (d, hm, c) => ({ id: 'e' + (++n), k: 'fx', t: T(d, hm), c });
const none = d => ({ id: 'n' + (++n), k: 'none', t: T(d, '21:00'), d });
const NOW = T('2026-11-30', '12:00');

// ---- days ----
eq('a day key', E.dayKey(T('2026-11-10', '08:00'), 0), '2026-11-10');
eq('before the day-start hour belongs to the day before', E.dayKey(T('2026-11-10', '01:30'), 4), '2026-11-09');
eq('adding days crosses a month', E.keyAdd('2026-10-31', 1), '2026-11-01');
eq('poor sleep belongs to the night before', E.fxDay(fx('2026-11-10', '07:00', 'sleep'), 0), '2026-11-09');
eq('a headache belongs to its own day', E.fxDay(fx('2026-11-10', '07:00', 'head'), 0), '2026-11-10');

// ---- what a food holds ----
{ const a = E.amounts(F.milk, 2); eq('milk x2: sugars, lactose, other sugars, complex', [a.sug, a.lact, a.sugo, a.cplx, a.unk], [24, 24, 0, 0, 0]); }
{ const a = E.amounts(F.icecr, 1); eq('ice cream: lactose is part of the sugars', [a.sug, a.lact, a.sugo, a.cplx], [15, 4, 11, 1.5]); }
{ const a = E.amounts(F.rice, 1); near('rice: complex carbs are carbohydrate less fibre less sugars', a.cplx, 43.9); }
{ const a = E.amounts(F.donut, 1); eq('sugars not listed: nothing is guessed', [a.sug, a.cplx, a.unk], [0, 0, 24]); }
{ const a = E.amounts(F.gouda, 3); near('histamine estimate scales with portions', a.hist, 4.05); eq('and counts as a histamine food', [a.histN, a.histUnk], [3, 0]); }
{ const a = E.amounts(F.pizza, 1); eq('a histamine food with no figure', [a.hist, a.histN, a.histUnk], [0, 1, 1]); }
{ const a = E.amounts(F.typed, 1); eq('a food with no numbers', a.noNum, 1); }
{ const a = E.amounts(F.husk, 2), t = E.addInto(E.addInto(E.ZERO(), a), E.amounts(F.husk, 1)); eq('a value with no figure is carried as portions, never as zero', [a.x, t.x], [{ fib: 2 }, { fib: 3 }]);
  eq('a fibre supplement with no figure sits out of the fibre bar only', [E.usable(a, 'fib'), E.usable(a, 'fat')], [false, true]); }

// ---- rule 1: a day counts once it is closed ----
{ const S = { roll: 0, ev: [meal('2026-11-01', '08:00', [['steak', 1]]), meal('2026-11-02', '08:00', [['steak', 1]]), none('2026-11-02'), fx('2026-11-03', '10:00', 'head'), meal('2026-11-04', '08:00', [['rice', 1]]), fx('2026-11-04', '10:00', 'head')] };
  const I = E.index(S, food, NOW);
  eq('a meal alone does not close a day', I.D['2026-11-01'].closed, false);
  eq('a meal and "No effects today" close it', I.D['2026-11-02'].closed, true);
  eq('an effect with no meal does not', I.D['2026-11-03'].closed, false);
  eq('a meal and an effect do', I.D['2026-11-04'].closed, true);
  eq('reported days', E.reportedDays(I), 2); }

// ---- rule 3, after a meal: the next 4 hours ----
{ const S = { roll: 0, ev: [
    meal('2026-11-05', '08:00', [['steak', 2]]), fx('2026-11-05', '07:30', 'naus'), fx('2026-11-05', '11:59', 'head'), fx('2026-11-05', '12:01', 'gut'),
    meal('2026-11-05', '18:00', [['rice', 1]]),
    meal('2026-11-06', '23:00', [['steak', 1]]), fx('2026-11-07', '01:00', 'head'), none('2026-11-06'),
    meal('2026-11-07', '09:00', [['donut', 1]]), meal('2026-11-08', '09:00', [['steak', 1]]) ] };
  const I = E.index(S, food, NOW), U = E.mealUnits(I, 'fat');
  eq('meals read for fat: only on closed days', U.units.map(u => u.x), [28, 0, 14, 10]);
  eq('an effect before the meal does not count; one inside 4 hours does; one after does not', U.units[0].fx, ['head']);
  eq('a meal with nothing after it', U.units[1].fx, []);
  eq('the 4 hours can run past midnight', U.units[2].fx, ['head']);
  const C = E.mealUnits(I, 'cplx'); eq('carbs of a kind not listed sit out of the complex-carb bar', [C.units.length, C.left.length], [3, 1]);
  const early = E.bar(E.index({ roll: 0, ev: [meal('2026-11-05', '08:00', [['steak', 2]]), fx('2026-11-05', '07:30', 'naus')] }, food, T('2026-11-05', '09:00')), 'fat', 'meal');
  eq('a meal whose 4 hours have not passed, with nothing reported after it, is not read yet', early.n, 0); }

// ---- rule 3, over a day: that day, that night, the next day ----
{ const S = { roll: 0, ev: [
    meal('2026-11-10', '08:00', [['milk', 1]]), none('2026-11-10'), fx('2026-11-11', '07:00', 'sleep'),
    meal('2026-11-11', '08:00', [['milk', 2]]), fx('2026-11-11', '15:00', 'head'),
    meal('2026-11-12', '08:00', [['steak', 1]]), none('2026-11-12'),
    meal('2026-11-30', '08:00', [['milk', 1]]), none('2026-11-30') ] };
  const I = E.index(S, food, NOW), U = E.dayUnits(I, 'lact');
  eq('days read for lactose: closed days that have ended', U.units.map(u => [u.id, u.x]), [['2026-11-10', 12], ['2026-11-11', 24], ['2026-11-12', 0]]);
  eq('that night (poor sleep reported next morning) and the next day both count', U.units[0].fx.sort(), ['head', 'sleep']);
  eq('the day itself', U.units[1].fx, ['head']);
  eq('a day with nothing that day, that night or the next', U.units[2].fx, []); }

// ---- rule 6 and 8: steps, each shown from its first entry ----
eq('step width for a 60 g range', E.stepWidth(60), 10);
eq('step width for a 3 mg range', E.stepWidth(3), 0.5);
{ const units = []; for (let i = 0; i < 6; i++) units.push({ x: 5, fx: [], id: 'a' + i }); for (let i = 0; i < 2; i++) units.push({ x: 35, fx: ['head'], id: 'b' + i }); units.push({ x: 60, fx: ['head', 'gut'], id: 'c' }); units.push({ x: 60, fx: [], id: 'd' });
  const B = E.steps(units);
  eq('six steps of 10 g', [B.w, B.steps.length, B.max], [10, 6, 60]);
  eq('entries land in their step, the top edge included', B.steps.map(s => s.n), [6, 0, 0, 2, 0, 2]);
  eq('share of entries followed by an effect', B.steps.map(s => s.share), [0, null, null, 1, null, 0.5]);
  eq('a step shows from its first entry', E.steps([{ x: 5, fx: ['head'], id: 1 }]).steps.filter(s => s.n).map(s => [s.n, s.k, s.share]), [[1, 1, 1]]);
  eq('effects counted by kind, once per entry', B.steps[5].fx, { head: 1, gut: 1 });
  eq('no amounts, no bar', E.steps([{ x: 0, fx: [], id: 1 }]).steps.length, 0); }
// "none of it" has its own cell, so a meal with no lactose is never counted as a meal with a little
{ const B = E.steps([{ x: 0, fx: [], id: 1 }, { x: 0, fx: ['gut'], id: 2 }, { x: 0.001, fx: [], id: 3 }, { x: 4, fx: ['gut'], id: 4 }, { x: 12, fx: ['gut'], id: 5 }]);
  eq('the none cell: its entries, and how many were followed by an effect', [B.zero.n, B.zero.k, B.zero.share], [3, 1, 1 / 3]);
  eq('the steps hold only the entries with some of it', B.steps.map(s => s.n), [0, 0, 1, 0, 0, 1]);
  eq('everything is counted once', B.zero.n + B.steps.reduce((t, s) => t + s.n, 0), B.n);
  eq('with no amounts at all, the none cell still holds the entries', E.steps([{ x: 0, fx: ['head'], id: 1 }]).zero.k, 1); }

// ---- over a day: when nothing is reported for the day after, a day with no effect of its own is not settled ----
{ const F = { a: { kcal: 100, fat: 10, prot: 5, carb: 0, fib: 0, sug: 0, lact: 0, alc: 0 } };
  const ev = [meal('2026-11-10', '12:00', [['a', 1]]), none('2026-11-10'),                  // nothing at all on the 11th
    meal('2026-11-12', '12:00', [['a', 2]]), fx('2026-11-12', '13:00', 'head'),              // nothing on the 13th, but its own headache is there
    meal('2026-11-14', '12:00', [['a', 3]]), none('2026-11-14'), none('2026-11-15')];        // the 15th: a tap, and no meal
  const I = E.index({ roll: 0, ev }, k => F[k], NOW);
  eq('a day with no effect is not counted when nothing is reported for the day after; a day with its effect is; a day followed by a “No effects” tap is', E.bar(I, 'fat', 'day').units.map(u => [u.id, u.fx.length]), [['2026-11-12', 1], ['2026-11-14', 0]]);
  eq('the tab is told how many days wait for that reason', E.waiting(I, 'day'), { soon: 0, open: 0, next: 1 });
  eq('with another effect picked, the day with the headache is not settled either', [E.bar(I, 'fat', 'day', ['gut']).units.map(u => u.id), E.waiting(I, 'day', ['gut'])], [['2026-11-14'], { soon: 0, open: 0, next: 2 }]);
  eq('an effect entered on the day after is a report for it, even poor sleep, which belongs to the night before', (() => { const J = E.index({ roll: 0, ev: ev.concat([fx('2026-11-11', '07:00', 'sleep')]) }, k => F[k], NOW); return E.bar(J, 'fat', 'day').units.map(u => [u.id, u.fx.length]); })(), [['2026-11-10', 1], ['2026-11-12', 1], ['2026-11-14', 0]]);
  eq('after a meal nothing changes: the three meals are counted', E.bar(I, 'fat', 'meal').n, 3);
  eq('one food: the unsettled day with it waits', [E.foodReading(I, 'a', null).times, E.foodReading(I, 'a', null).wait], [2, 1]); }

// ---- rule 9: the app puts no number on luck ----
eq('the reading rules hold nothing that works out a luck number', ['luck', 'stepLuck', 'stepRest', 'foodLuck', 'dealt', 'across', 'DEALS'].filter(k => k in E), []);

// ---- 0.5.0: the kinds of fat and sugar, sodium and selenium, and a food that holds a thing with no figure ----
{ const Z = { kcal: 0, fat: 0, prot: 0, carb: 0, fib: 0, sug: 0, lact: 0, alc: 0 }, K = { pear: Object.assign({}, Z, { g: 178, carb: 27, sug: 17, fib: 5, c: { frs: 11.4, gluc: 4.6, sucr: 1.3, fruc: 6.8, sorb: 7.3, na: 2, sat: 0.04 } }),
    bar: Object.assign({}, Z, { fat: 12, carb: 30, sug: 20, x: ['frs', 'gluc', 'sucr', 'malt', 'gal', 'fruc'], c: { sat: 7, mono: 4, poly: 1, na: 40 } }) };
  const ev = [meal('2026-11-10', '08:00', [['pear', 1]]), fx('2026-11-10', '09:00', 'gut'), meal('2026-11-10', '12:00', [['bar', 1]]), meal('2026-11-10', '18:00', [['pear', 2], ['bar', 1]])];
  const I = E.index({ roll: 0, ev }, k => K[k], T('2026-11-13', '12:00'));
  eq('a meal with a food whose sugars are not split sits out of each kind of sugar, and of excess fructose, but not of fat', ['frs', 'gluc', 'fruc', 'sat', 'sorb'].map(b => [b, E.bar(I, b, 'meal').n, E.bar(I, b, 'meal').left]), [['frs', 1, 2], ['gluc', 1, 2], ['fruc', 1, 2], ['sat', 3, 0], ['sorb', 3, 0]]);
  eq('the amounts are the food’s, times the servings', [E.mealUnits(I, 'sorb').units.map(u => u.x), E.mealUnits(I, 'na').units.map(u => u.x)], [[7.3, 0, 14.6], [2, 40, 44]]);
  eq('the kinds sit under their row: a group stands where its best row would, with its parent first', E.grouped([{ b: 'cplx' }, { b: 'gluc' }, { b: 'poly' }, { b: 'fat' }, { b: 'lact' }, { b: 'sug' }]).map(r => r.b), ['cplx', 'sug', 'gluc', 'lact', 'fat', 'poly']);
  eq('the nutrients are rows, but not compounds in a meal’s count of compounds', [E.NUTR.every(k => E.COMPS.includes(k)), E.groups(E.amounts(K.bar, 1)), E.groups(E.amounts(K.pear, 1))], [true, 0, 2]);
  eq('amounts closer than a thousandth of the highest count as one amount, to a power of ten', [E.snap([{ x: 5 }, { x: 5.001 }, { x: 22 }]).map(u => +u.x.toFixed(6)), E.snap([{ x: 0.026 }, { x: 0.0263 }]).map(u => +u.x.toFixed(6)), E.snap([{ x: 900 }, { x: 899.6 }]).map(u => u.x)], [[5, 5, 22], [0.026, 0.0263], [900, 900]]);
  eq('the tab can have 39 rows', E.FAMS.reduce((t, f) => t + f[1].length, 0), 39); }

// ---- the mark: the amount that leaves the fewest meals on the wrong side of it, and the order of the rows ----
{ const U = (x, hit) => ({ x, fx: hit ? ['head'] : [] }), many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  // 200 meals, a headache after 40. Lactose: those 40 held 52 g and up; 30 of the others held under 50 g and 130 held none.
  const lact = many(40, i => U(52 + i, true)).concat(many(30, i => U(3 + i * 1.5, false)), many(130, () => U(0, false)));
  eq('an amount separates the two: the mark is the lowest amount a meal with the effect held, and nothing is on the wrong side', E.split(lact), { at: 52, below: 46.5, dir: 'up', wrong: 0, hitIn: 40, restIn: 160, nHit: 40, nRest: 160 });
  // fat: the 40 between 8 and 69 g, the 160 others between 3 and 79 g
  const fat = many(40, i => U(8 + i * 61 / 39, true)).concat(many(160, i => U(3 + i * 76 / 159, false)));
  eq('the two are spread over the same amounts: no mark', [E.split(fat).at, E.split(fat).wrong], [null, 40]);
  eq('several amounts do as well: the lowest of them is the mark', E.split([U(60, true), U(70, true), U(10, false), U(65, false)]), { at: 60, below: 10, dir: 'up', wrong: 1, hitIn: 2, restIn: 1, nHit: 2, nRest: 2 });
  eq('a mark that only splits off the top of the larger side is not kept', E.split(many(15, () => U(100, true)).concat([U(10, true)], many(5, () => U(100, false)))).at, null);
  eq('the lowest amount is never the mark: something has to sit under it', E.split([U(4, true), U(4, false)]).at, null);
  eq('with nothing on one side there is no mark', [E.split([U(5, true), U(9, true)]).at, E.split([U(5, false), U(9, false)]).at, E.split([]).at], [null, null, null]);
  eq('a trace of it counts as none', E.split([U(0.004, false), U(0, false), U(3, true)]), { at: 3, below: 0, dir: 'up', wrong: 0, hitIn: 1, restIn: 2, nHit: 1, nRest: 2 });
  // from the first meals on: one meal with an effect after it, two without
  const Z = { kcal: 0, fat: 0, prot: 0, carb: 0, fib: 0, sug: 0, lact: 0, alc: 0 }, W = { rich: Object.assign({}, Z, { fat: 20 }), milk: Object.assign({}, Z, { fat: 5, carb: 10, sug: 10, lact: 10 }), bran: Object.assign({}, Z, { fat: 5, fib: 9 }), both: Object.assign({}, Z, { fat: 20, fib: 9 }) };
  const first = E.rows(E.index({ roll: 0, ev: [meal('2026-11-10', '08:00', [['milk', 1]]), meal('2026-11-10', '13:00', [['rich', 1]]), fx('2026-11-10', '14:00', 'head'), meal('2026-11-11', '12:00', [['milk', 1]]), none('2026-11-11')] }, k => W[k], NOW), 'meal');
  eq('three meals are enough for a mark, and the rows with one come first', first.slice(0, 3).map(r => [r.b, r.s.at, r.s.dir, r.s.wrong]), [['fat', 20, 'up', 0], ['sug', 10, 'down', 0], ['lact', 10, 'down', 0]]);
  eq('lactose is read downward here: the meal with the effect held none, the two others 10 g', first.find(r => r.b === 'lact').s, { at: 10, below: 0, dir: 'down', wrong: 0, hitIn: 1, restIn: 2, nHit: 1, nRest: 2 });
  eq('the rows with no mark keep their own order', first.slice(3).map(r => r.b), E.FAMS.reduce((a, f) => a.concat(f[1]), []).filter(b => ['fat', 'sug', 'lact'].indexOf(b) < 0));
  // an effect that comes with less of a thing: the four meals with it held 0, 0, 0 and 10 mg; the four others 80, 90, 100 and 0
  eq('the mark reads downward when that leaves fewer on the wrong side: under 80 mg, 4 of 4 with; from 80 mg up, 3 of 4 without', E.split([U(0, true), U(0, true), U(0, true), U(10, true), U(80, false), U(90, false), U(100, false), U(0, false)]), { at: 80, below: 10, dir: 'down', wrong: 1, hitIn: 4, restIn: 3, nHit: 4, nRest: 4 });
  eq('read downward, a mark has to do better than none too', E.split([U(0, true), U(5, true), U(0, false), U(5, false)]).at, null);
  eq('every row carries its meals, the top of its scale and whether any meal held it', [first.length, first[0].units.length, first[0].max, first[0].any, first.find(r => r.b === 'fib').any], [E.FAMS.reduce((t, f) => t + f[1].length, 0), 3, 20, true, false]);
  // eight days, one meal each. Fibre: the 3 with the effect held 9 g, the 5 others none. Fat: 2 of the 3 held 20 g, and so did 1 of the 5.
  const days = [['both', 1], ['both', 1], ['bran', 1], ['milk', 0], ['milk', 0], ['milk', 0], ['milk', 0], ['rich', 0]], ev = [];
  days.forEach(([k, hit], i) => { const d = '2026-11-' + String(i + 1).padStart(2, '0'); ev.push(meal(d, '12:00', [[k, 1]]), hit ? fx(d, '13:00', 'head') : none(d)); });
  const R = E.rows(E.index({ roll: 0, ev }, k => W[k], NOW), 'meal');
  eq('the row with the fewest on the wrong side comes first, whatever its place in the fixed order', R.slice(0, 5).map(r => [r.b, r.s.at, r.s.dir, r.s.wrong]), [['fib', 9, 'up', 0], ['sug', 10, 'down', 1], ['lact', 10, 'down', 1], ['fat', 20, 'up', 2], ['sat', null, null, 3]]);   // the first row with no mark is the first in the fixed order: saturated fat, under fat
  // 0.8.0: a row with a mark carries its record and the word it earns; a row with none carries neither. Ten meals are too few for any word but "too early".
  eq('every row with a mark carries a record and a word, and after ten meals the word is "too early" for all of them', [R.filter(r => r.s.at != null).every(r => r.rec && r.st === 'early'), R.filter(r => r.s.at == null).every(r => r.rec === null && r.st === null), 'clear' in E || R.some(r => 'clear' in r)], [true, true, false]);
  eq('with one effect picked that was never reported, nothing is on the "with" side and no row has a mark', E.rows(E.index({ roll: 0, ev }, k => W[k], NOW), 'meal', ['gut']).filter(r => r.s.at != null).length, 0); }

// ---- a drink is an entry like any other: water alone is a meal that holds nothing, and a flavoured one holds a portion of flavouring ----
{ const Z = { kcal: 0, fat: 0, prot: 0, carb: 0, fib: 0, sug: 0, lact: 0, alc: 0 }, W = { water: Z, fizz: Object.assign({ c: { flav: 1 } }, Z) };
  const S = { roll: 0, ev: [meal('2026-11-10', '08:00', [['water', 2]]), meal('2026-11-10', '12:00', [['fizz', 1]]), fx('2026-11-10', '12:45', 'gut'), meal('2026-11-11', '12:00', [['fizz', 2]]), none('2026-11-11')] };
  const I = E.index(S, k => W[k], NOW), fat = E.line(I, 'fat', 'meal'), fl = E.line(I, 'flav', 'meal');
  // 08:00 water: nothing in its 4 hours. 12:00 flavoured: an effect 45 minutes later. The next day's flavoured: a day with none.
  eq('water alone sits on a side of every line, with an amount of zero', [fat.n, fat.hit.n, fat.hit.lo, fat.hit.hi, fat.rest.n, fat.rest.lo, fat.rest.hi], [3, 1, 0, 0, 2, 0, 0]);
  eq('the flavouring line counts the entries that held any, on each side', [fl.hit.ate, fl.hit.n, fl.rest.ate, fl.rest.n], [1, 1, 1, 2]);
  eq('and it counts portions', [E.amounts(W.fizz, 2).flav, E.amounts(W.water, 2).flav], [2, 0]); }

// ---- the data view: the meals or days an effect was reported for, beside all the others. Nothing is averaged. ----
{ const F2 = { a: { kcal: 100, fat: 10, prot: 5, carb: 0, fib: 0, sug: 0, lact: 0, alc: 0, c: { caf: 50, gos: 1 } }, b: { kcal: 50, fat: 2, prot: 1, carb: 0, fib: 0, sug: 0, lact: 0, alc: 10, h: true, hist: 1.5 } };
  const S = { roll: 0, ev: [ meal('2026-11-10', '12:00', [['a', 1]]), fx('2026-11-10', '13:00', 'head'),
    meal('2026-11-11', '12:00', [['a', 2], ['b', 1]]), none('2026-11-11'),
    meal('2026-11-12', '12:00', [['b', 3]]), fx('2026-11-12', '13:00', 'gut'),
    meal('2026-11-13', '12:00', [['a', 1]]), none('2026-11-13'), none('2026-11-14') ] };      // the 14th: a tap and no meal, so the 13th is answered for
  const I = E.index(S, k => F2[k], NOW);
  eq('a food carries its compounds, times the portions', [E.amounts(F2.a, 2).caf, E.amounts(F2.a, 2).gos], [100, 2]);
  // over a day, an effect counts for its own day and for the day before it: Nov 10, 11 and 12 are "with", Nov 13 is "without"
  eq('grams: how many on each side, and the lowest and highest', E.line(I, 'fat', 'day'), { b: 'fat', hit: { n: 3, ate: 3, lo: 6, hi: 22 }, rest: { n: 1, ate: 1, lo: 10, hi: 10 }, left: 0, n: 4 });
  eq('milligrams: a day with none of it sets the lowest at zero', [E.line(I, 'caf', 'day').hit, E.line(I, 'caf', 'day').rest], [{ n: 3, ate: 2, lo: 0, hi: 100 }, { n: 1, ate: 1, lo: 50, hi: 50 }]);
  eq('portions: how many held any', [E.line(I, 'gos', 'day').hit.ate, E.line(I, 'gos', 'day').hit.n, E.line(I, 'gos', 'day').rest.ate, E.line(I, 'gos', 'day').rest.n], [2, 3, 1, 1]);
  eq('one effect picked: only that effect puts a day on the "with" side', [E.line(I, 'fat', 'day', ['head']).hit.n, E.line(I, 'fat', 'day', ['head']).rest.n], [1, 3]);
  eq('two effects picked together: a day needs both', [E.line(I, 'fat', 'day', ['head', 'gut'], true).hit.n, E.line(I, 'fat', 'day', ['head', 'gut'], false).hit.n], [0, 3]);
  eq('after a meal: the 4 hours after it', [E.line(I, 'fat', 'meal').hit, E.line(I, 'fat', 'meal').rest], [{ n: 2, ate: 2, lo: 6, hi: 10 }, { n: 2, ate: 2, lo: 10, hi: 22 }]);
  eq('every line of every family is there', E.table(I, 'day').map(f => [f.f, f.rows.length]), E.FAMS.map(f => [f[0], f[1].length]));
  eq('flavourings are a line of the “added” family, counted in portions', [E.COMPS.includes('flav'), E.TAGS.includes('flav'), E.FAMS.find(f => f[0] === 'added')[1]], [true, true, ['sulph', 'nitr', 'swt', 'flav', 'cmc', 'psb', 'carr', 'emul']]);
  eq('eaten together: 3 or more aged or fermented portions, and alcohol with one', E.together(I, 'day'), { nHit: 3, nRest: 1, three: { hit: 1, rest: 0 }, both: { hit: 2, rest: 0 }, many: { hit: 0, rest: 0 } });
  eq('a line opened with one effect picked counts only that effect', (() => { const B = E.bar(I, 'fat', 'day', ['gut']); return [B.n, [B.zero].concat(B.steps).reduce((t, s) => t + s.k, 0)]; })(), [4, 2]);
  eq('a meal entered just now waits for its 4 hours; today and yesterday wait until the day after each is over', (() => { const J = E.index(S, k => F2[k], T('2026-11-13', '13:00')); return [E.waiting(J, 'meal'), E.waiting(J, 'day'), E.line(J, 'fat', 'meal').n, E.line(J, 'fat', 'day').n]; })(), [{ soon: 1, open: 0, next: 0 }, { soon: 2, open: 0, next: 0 }, 3, 2]);
  eq('a meal counts at once when an effect is reported after it, before its 4 hours are over', (() => { const J = E.index({ roll: 0, ev: [meal('2026-11-10', '12:00', [['a', 1]]), fx('2026-11-10', '13:00', 'head')] }, k => F2[k], T('2026-11-10', '13:30')); return [E.line(J, 'fat', 'meal').hit.n, E.line(J, 'fat', 'meal').rest.n, E.waiting(J, 'meal')]; })(), [1, 0, { soon: 0, open: 0, next: 0 }]);
  eq('...but not for another effect: with gut picked, that meal still waits', (() => { const J = E.index({ roll: 0, ev: [meal('2026-11-10', '12:00', [['a', 1]]), fx('2026-11-10', '13:00', 'head')] }, k => F2[k], T('2026-11-10', '13:30')); return [E.line(J, 'fat', 'meal', ['gut']).n, E.waiting(J, 'meal', ['gut'])]; })(), [0, { soon: 1, open: 0, next: 0 }]);
  eq('picked together, a meal waits until both are reported after it', (() => { const J = E.index({ roll: 0, ev: [meal('2026-11-10', '12:00', [['a', 1]]), fx('2026-11-10', '13:00', 'head')] }, k => F2[k], T('2026-11-10', '13:30')); return [E.line(J, 'fat', 'meal', ['head', 'gut'], true).n, E.waiting(J, 'meal', ['head', 'gut'], true).soon, E.line(J, 'fat', 'meal', ['head', 'gut'], false).hit.n]; })(), [0, 1, 1]);
  eq('an effect entered at the meal’s own minute counts as after it', (() => { const J = E.index({ roll: 0, ev: [meal('2026-11-10', '12:00', [['a', 1]]), fx('2026-11-10', '12:00', 'head')] }, k => F2[k], T('2026-11-10', '12:30')); return E.line(J, 'fat', 'meal').hit.n; })(), 1);
  eq('a day left open keeps its meal out, and says so', (() => { const J = E.index({ roll: 0, ev: [meal('2026-11-10', '12:00', [['a', 1]])] }, k => F2[k], NOW); return [E.waiting(J, 'meal'), E.waiting(J, 'day'), E.line(J, 'fat', 'meal').n]; })(), [{ soon: 0, open: 1, next: 0 }, { soon: 0, open: 1, next: 0 }, 0]);
  eq('a caffeine pill has no figure, so its meal sits out of the caffeine line', E.usable(E.amounts({ kcal: 0, fat: 0, prot: 0, carb: 0, fib: 0, x: ['caf'] }, 1), 'caf'), false); }

// ---- rules 2, 4 and 7: one food ----
{ const S = { roll: 0, ev: [
    meal('2026-11-14', '12:00', [['icecr', 1], ['steak', 1]]), fx('2026-11-14', '09:00', 'naus'), fx('2026-11-14', '15:00', 'head'), fx('2026-11-15', '07:00', 'sleep'), fx('2026-11-15', '10:00', 'lowen'),
    meal('2026-11-15', '12:00', [['steak', 1]]),
    meal('2026-11-16', '12:00', [['icecr', 2], ['donut', 1]]), none('2026-11-16'),
    meal('2026-11-17', '12:00', [['icecr', 0.5]]), meal('2026-11-17', '19:00', [['icecr', 0.5]]), fx('2026-11-17', '20:00', 'head'),
    meal('2026-11-18', '12:00', [['steak', 1]]), fx('2026-11-18', '13:00', 'gut') ] };
  const I = E.index(S, food, NOW), R = E.foodReading(I, 'icecr', new Set(['steak', 'icecr']));
  eq('days it was eaten on', R.times, 3);
  eq('rows by the amount eaten that day', R.rows.map(r => [r.q, r.n]), [[1, 2], [2, 1]]);
  eq('same day: only effects reported after the food', R.rows[0].same, { head: 2 });
  eq('that night', R.rows[0].night, { sleep: 1 });
  eq('next day', R.rows[0].next, { lowen: 1, gut: 1 });
  eq('the days without it stay on screen', [R.without.n, R.without.fx], [2, { lowen: 1, gut: 1 }]);
  eq('how clean it was: days where nothing else was new', R.clean, 2);
  eq('days with any effect that day, that night or the next day, at each amount', R.rows.map(r => r.k), [2, 1]); }

// ---- a day is read once the day after it is over, and a day without a food is read over the same span as a day with it ----
{ const S = { roll: 0, ev: [
    meal('2026-11-10', '12:00', [['steak', 1]]), none('2026-11-10'),
    meal('2026-11-11', '12:00', [['icecr', 1]]), fx('2026-11-11', '18:00', 'head'),
    meal('2026-11-12', '12:00', [['steak', 1]]), none('2026-11-12'),
    meal('2026-11-13', '12:00', [['icecr', 1]]), none('2026-11-13'), none('2026-11-14') ] };
  const late = E.index(S, food, NOW), R = E.foodReading(late, 'icecr', null);
  eq('a day without the food takes the next day’s effects, as a day with it does: the 10th is followed by a headache on the 11th', [R.without.n, R.without.fx], [2, { head: 1 }]);
  eq('...and the days with it are read as before', [R.times, R.rows.map(r => [r.q, r.n, r.k]), R.rows[0].same, R.rows[0].next, R.wait], [2, [[1, 2, 1]], { head: 1 }, {}, 0]);
  const mid = E.index(S, food, T('2026-11-14', '10:00')), M = E.foodReading(mid, 'icecr', null);
  eq('on the 14th the 13th is not read yet, since the 14th is not over: one day with the food waits', [M.times, M.wait, M.without.n], [1, 1, 2]);
  eq('over a day, the same: three days are read and one waits', [E.bar(mid, 'fat', 'day').n, E.waiting(mid, 'day')], [3, { soon: 1, open: 0, next: 0 }]);
  const next = E.index(S, food, T('2026-11-15', '00:01'));
  eq('one minute into the 15th, the 13th is read', [E.bar(next, 'fat', 'day').n, E.waiting(next, 'day'), E.foodReading(next, 'icecr', null).wait], [4, { soon: 0, open: 0, next: 0 }, 0]); }

// ---- Nutrition: what went in, over today, the week and the month ----
{ const S = { roll: 0, ev: [] }; for (let d = 1; d <= 9; d++) { const k = '2026-11-' + (d < 10 ? '0' + d : d); S.ev.push(meal(k, '08:00', [['steak', 1]])); for (let i = 0; i < (d === 5 ? 4 : 1); i++) S.ev.push(fx(k, '1' + i + ':00', 'head')); }
  S.ev.push(meal('2026-11-10', '08:00', [['milk', 1]]), fx('2026-11-10', '09:00', 'gut'), fx('2026-11-10', '09:30', 'naus'), fx('2026-11-10', '10:00', 'sleep'));
  const now = T('2026-11-10', '11:00'), I = E.index(S, food, now);
  eq('today: what went in', [E.went(I, 'today').am.lact, E.went(I, 'today').meals], [12, 1]);
  eq('this week: days with meals', E.went(I, 'week').days, 7);
  eq('the month: every day with a meal', [E.went(I, 'month').days, E.went(I, 'month').meals], [10, 10]);
  eq('complete days are counted', E.reportedDays(I), 10);
  eq('the reading rules hold no Effects bar and no "last 4 hours" period', ['came', 'cameMax', 'BAR_DAYS'].filter(k => k in E), []); }

// ---- eaten together: a meal or a day that held 5 compounds or more ----
{ const Z = { kcal: 100, fat: 5, prot: 5, carb: 10, fib: 1, sug: 2, lact: 0, alc: 0 };
  const F3 = { six: Object.assign({}, Z, { alc: 10, h: true, hist: 1, c: { caf: 50, tyr: 1, glu: 1, fru: 1 } }), four: Object.assign({}, Z, { c: { caf: 50, glu: 1, fru: 1, swt: 1 } }), plain: Z, one: Object.assign({}, Z, { c: { flav: 1 } }) };
  eq('alcohol, caffeine, histamine food and each other compound count once', [E.groups(E.amounts(F3.six, 2)), E.groups(E.amounts(F3.four, 1)), E.groups(E.amounts(F3.plain, 1))], [6, 4, 0]);
  const S = { roll: 0, ev: [meal('2026-11-10', '08:00', [['six', 1]]), fx('2026-11-10', '09:00', 'head'), meal('2026-11-10', '18:00', [['four', 1]]),
    meal('2026-11-11', '08:00', [['four', 1], ['one', 1]]), meal('2026-11-11', '18:00', [['plain', 1]]), none('2026-11-11'), none('2026-11-12')] };
  const I = E.index(S, k => F3[k], NOW), G = E.together(I, 'meal'), D = E.together(I, 'day');
  // after a meal: the six-compound meal is "with"; four, then four and one more (5), then none are "without"
  eq('after a meal: the meals that held 5 or more, on each side', [E.MANY, G.nHit, G.nRest, G.many], [5, 1, 3, { hit: 1, rest: 1 }]);
  // over a day: Nov 10 held 7 different ones and has the headache; Nov 11 held 5 and has none
  eq('over a day: a day’s compounds are counted once each, not added up', [D.nHit, D.nRest, D.many], [1, 1, { hit: 1, rest: 1 }]); }

// ---- the pie ----
{ const P = E.pie({ fat: 140, prot: 95, cplx: 55, lact: 0, sugo: 5, fib: 6, unk: 0, alc: 0 });
  eq('slices with nothing in them are left out', P.slices.map(s => s.k), ['fat', 'prot', 'cplx', 'sugo', 'fib']);
  eq('the slices add up to exactly 100', P.slices.reduce((s, x) => s + x.pct, 0), 100);
  eq('an empty plate has no pie', E.pie(E.ZERO()).slices.length, 0); }
for (const am of [{ fat: 1, prot: 1, cplx: 1 }, { fat: 33.3, prot: 33.3, cplx: 33.4, fib: 0.2 }, { fat: 7, prot: 2, lact: 3, sugo: 1, fib: 0.1, unk: 5, alc: 9 }]) eq('always 100: ' + JSON.stringify(am), E.pie(am).slices.reduce((s, x) => s + x.pct, 0), 100);

// ---- Health Canada's reference amounts: shared/nutrition.js since 0.5.2, read out of the same shipped file ----
{ const html = fs.readFileSync(path.join(__dirname, '..', '..', 'threshold', 'app', 'index.html'), 'utf8'), a = html.indexOf('/* ==== shared/nutrition.js'), b = html.indexOf('/* ==== end of shared/nutrition.js ==== */');
  const nb = { module: { exports: {} } }; vm.runInNewContext(html.slice(a, b) + '\n;module.exports=NUTRI;', nb); const N = nb.module.exports;
  const m = N.needs({ sex: 'm', age: 'a2' }), f = N.needs({ sex: 'f', age: 'a1' }), pg = N.needs({ sex: 'f', age: 'a2', preg: true }), hi = N.needs({}), vg = N.needs({ sex: 'm', age: 'a2', veg: true });
  eq('a man of 31 to 50', [m.ca, m.fe, m.fib, m.prot], [1000, 8, 38, 56]);
  eq('a woman of 19 to 30', [f.ca, f.fe, f.fib, f.prot], [1000, 18, 25, 46]);
  eq('pregnant', [pg.fe, pg.fol, pg.prot], [27, 600, 71]);
  eq('skipped: the higher of the two', [hi.fe, hi.mg], [18, 420]);
  eq('vegetarian: iron 1.8 times', vg.fe, 14);
  eq('with a weight, protein is 0.8 g per kg', N.needs({ sex: 'm', age: 'a2', kg: 90 }).prot, 72);
  eq('the engine has no reference table of its own any more', 'reference' in E, false); }

// ---- the import from the Food Trial Log ----
{ const o = { v: 4, route: 'fast', roll: 4, p: { sex: 'm', age: 'a2', life: ['veg'] }, amt: { rice: 2 }, ev: [], fast: { start: '2026-10-01' }, base0: ['steak', 'rice', 'milk'],
    adds: [{ key: 'gouda', d: '2026-10-05', at: 5, why: 's2' }, { key: 'icecr', d: '2026-10-06', at: 6, why: 's2' }],
    cuts: [{ key: 'milk', d: '2026-10-02', at: 2, why: 'swap' }, { key: 'icecr', d: '2026-10-07', at: 7, why: 'fall' }, { key: 'donut', d: '2026-10-09', at: 9, why: 'roll' }, { key: 'old', d: '2026-09-01', at: 1, why: 'fall' }],
    tests: [{ key: 'icecr', route: 'fast', d1: '2026-10-12', end: '2026-10-13', endAt: 13, res: 'react' }, { key: 'pizza', route: 'fast', d1: '2026-10-15', end: '2026-10-18', endAt: 18, res: 'none' }, { key: 'typed', route: 'fast', d1: '2026-10-20', end: '2026-10-20', endAt: 20, res: 'react', allergy: true }] };
  const r = E.importGut(o);
  eq('my list, with usual amounts', r.list, [{ key: 'steak', q: 1 }, { key: 'rice', q: 2 }, { key: 'gouda', q: 1 }, { key: 'pizza', q: 1 }]);
  eq('rejected: failed a trial, with how many times', r.out.map(x => [x.key, x.why, x.times, !!x.allergy]), [['typed', 'react', 1, true], ['icecr', 'react', 2, false], ['donut', 'roll', 1, false]]);
  eq('set aside: only swapped out or stopped in step 1', r.aside.map(x => [x.key, x.why]), [['milk', 'swap']]);
  eq('the foods that held', r.fine, ['gouda', 'pizza']);
  eq('profile and day start come over', [r.p, r.roll], [{ sex: 'm', age: 'a2', life: ['veg'] }, 4]);
  eq('not a Food Trial Log save', E.importGut({ foo: 1 }), null);
  eq('a log-only save brings the profile, no lists', E.importGut({ ev: [], route: 'log', p: { sex: 'f' } }).list, []);
  const c = E.common(['icecr', 'milk', 'gouda'], ['steak', 'rice'], food);
  eq('in common: counts only', c.rows.map(x => [x.b, x.o, x.on, x.l, x.ln]), [['dairy', 3, 3, 0, 2]]);
  eq('typical serving, rejected against my list', c.typ.find(x => x.k === 'lact'), { k: 'lact', o: 4, l: 0 }); }

// ---- the hours after a meal are the person's own setting, 1 to 8 on the slider, and 4 unless they move it ----
{ const d = '2026-11-02', S = { roll: 0, ev: [meal(d, '07:00', [['milk', 1]]), meal(d, '12:00', [['steak', 1]]), meal(d, '17:00', [['rice', 1]]), fx(d, '09:00', 'gut'), fx(d, '14:00', 'head'), fx(d, '16:00', 'naus'), fx(d, '18:00', 'lowen'), fx(d, '22:00', 'edgy')] };
  const at = h => E.mealUnits(E.index(Object.assign({ twin: h }, S), food, NOW), 'fat').units.map(u => u.fx.join('+'));
  eq('at 8 hours an effect can count for two meals: 2 p.m. for the 7 a.m. meal and for noon, 6 p.m. for noon and for 5 p.m.', at(8), ['gut+head', 'head+naus+lowen', 'lowen+edgy']);
  eq('at 4 hours: 4 p.m. still counts for noon, 2 p.m. no longer counts for 7 a.m.', at(4), ['gut', 'head+naus', 'lowen']);
  eq('at 1 hour: from the time on the meal to one hour after it, and no further', at(1), ['', '', 'lowen']);
  eq('with no setting, or one that is not a stop of the slider, it is 4 hours', [undefined, 0, 9, 2.5, '8'].map(h => E.index(Object.assign({ twin: h }, S), food, NOW).win / E.H), [4, 4, 4, 4, 4]);
  eq('the slider has eight stops, one hour apart', E.WINS, [1, 2, 3, 4, 5, 6, 7, 8]);
  const quiet = { roll: 0, ev: S.ev.filter(e => e.c !== 'lowen' && e.c !== 'edgy') }, soon = h => E.waiting(E.index(Object.assign({ twin: h }, quiet), food, T(d, '20:00')), 'meal').soon;
  eq('a meal waits until its own hours are over: at 8 p.m. the 5 p.m. meal has settled at 2 hours and is still waiting at 4', [soon(2), soon(4)], [0, 1]); }

// ---- rule 10: the record of a mark, and the word it earns ----
{ const H = E.H, U = (i, x, hit) => ({ id: 'm' + i, t: i * 6 * H, x, fx: hit ? ['head'] : [] }), W4 = 4 * H;
  // the plain way, to hold the engine's quick one to: before each entry, the mark is drawn afresh by splitIn() from the earlier entries whose reading was over
  const plain = (units, mode) => { const v = u => u.x > E.ZEPS ? u.x : 0, day = mode === 'day', u = units.slice().sort((p, q) => ((p.t || 0) - (q.t || 0)) || (p.id < q.id ? -1 : p.id > q.id ? 1 : 0)), o = { F: 0, inN: 0, inK: 0, outN: 0, outK: 0 };
    for (const e of u) { const before = u.filter(q => day ? q.id <= E.keyAdd(e.id, -2) : q.t + W4 <= e.t), nh = before.filter(q => q.fx.length).length, nr = before.length - nh; if (nh < 3 || nr < 3) continue;
      const s = E.splitIn(before.map(q => [v(q), q.fx.length > 0]).sort((p, q) => p[0] - q[0]), nh, nr); if (s.at == null) continue; const over = v(e) >= s.at, call = s.dir === 'up' ? over : !over;
      o.F++; if (call) { o.inN++; if (e.fx.length) o.inK++; } else { o.outN++; if (e.fx.length) o.outK++; } }
    return o; };
  // twelve meals six hours apart: an effect after every meal with 5 or more, none after the others
  const twelve = [1, 6, 2, 7, 1, 8, 3, 6, 2, 9, 1, 7].map((x, i) => U(i, x, x >= 5));
  // the 7th meal is the first placed (3 with and 3 without are read by then); from there every meal falls on the side the mark expects
  eq('a meal is placed once the meals before it hold 3 with the effect, 3 without, and a mark; here the last six are, all on the right side', E.record(twelve, 'meal', W4), { F: 6, inN: 3, inK: 3, outN: 3, outK: 0 });
  eq('the order the entries are handed over in does not matter: they are walked in the order they happened', E.record(twelve.slice().reverse(), 'meal', W4), E.record(twelve, 'meal', W4));
  eq('a meal whose hours were not over when the next one began does not help set the mark for it', E.record(twelve.map((u, i) => Object.assign({}, u, { t: i * 3 * H })), 'meal', W4).F, 5);   // meals three hours apart, four hours read: the meal just before is not in yet, so one meal fewer is placed
  eq('an effect that comes with less of a thing is placed the same way, read downward', E.record(twelve.map(u => Object.assign({}, u, { fx: u.x < 5 ? ['head'] : [] })), 'meal', W4), { F: 6, inN: 3, inK: 3, outN: 3, outK: 0 });
  eq('when every meal held the same amount, no mark can be set and nothing is placed', E.record(twelve.map(u => Object.assign({}, u, { x: 3 })), 'meal', W4), { F: 0, inN: 0, inK: 0, outN: 0, outK: 0 });
  eq('no entry is placed while one side is short of three, or when there are none at all', [E.record(twelve.slice(0, 6), 'meal', W4).F, E.record([], 'meal', W4)], [0, { F: 0, inN: 0, inK: 0, outN: 0, outK: 0 }]);
  // over a day: the day just before shares its effects with this one, so the mark is set from two days back and earlier
  const key = i => '2026-10-' + String(i + 1).padStart(2, '0'), days = [1, 6, 2, 7, 1, 8, 3, 6, 2, 9, 1, 7].map((x, i) => ({ id: key(i), x, fx: x >= 5 ? ['head'] : [] }));
  eq('over a day, the eighth day is the first placed: the day just before is left out of the mark', E.record(days, 'day', W4), { F: 5, inN: 3, inK: 3, outN: 2, outK: 0 });   // the days with 6, 2, 9, 1 and 7: three on the side the mark expects, two on the other
  // the quick walk gives what the plain one gives, on 3,000 made-up rows of every shape: with a rule, with the reverse rule, with none, by meal and by day
  { let a = 20261214; const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    let differ = 0, placed = 0;
    for (let i = 0; i < 3000; i++) { const mode = i % 2 ? 'day' : 'meal', len = 1 + Math.floor(rnd() * 60), lv = 1 + Math.floor(rnd() * 12), rule = rnd(), units = [];
      for (let k = 0; k < len; k++) { const x = rnd() < 0.25 ? 0 : Math.round(rnd() * lv) / 2, hit = rule < 0.3 ? rnd() < 0.4 : rule < 0.6 ? (x >= lv / 4 ? rnd() < 0.8 : rnd() < 0.15) : (x < lv / 4 ? rnd() < 0.8 : rnd() < 0.15);
        units.push(mode === 'day' ? { id: E.keyAdd('2026-01-01', 2 * k + (rnd() < 0.1 ? 1 : 0)), x, fx: hit ? ['a'] : [] } : { id: 'm' + k, t: Math.floor(k * (1 + 5 * rnd()) * H), x, fx: hit ? ['a'] : [] }); }
      const A = E.record(units, mode, W4), B = plain(units, mode); placed += A.F; if (JSON.stringify(A) !== JSON.stringify(B)) differ++; }
    eq('the record is the same whether each mark is drawn afresh or kept up entry by entry (3,000 made-up rows)', [differ, placed > 40000], [0, true]); }
  // the word: the two shares, set against the numbers in E.REC
  const st = (inK, inN, outK, outN) => E.standing({ F: inN + outN, inN, inK, outN, outK });
  eq('the numbers the words are held to', E.REC, { floor: 3, yes: [8, 20.25], lean: [5, 12.25], no: 20 });
  eq('with every entry on its expected side: too early up to 12 placed, a possible suspect from 13, a suspect from 21', [st(5, 5, 0, 7), st(5, 5, 0, 8), st(8, 8, 0, 12), st(8, 8, 0, 13), st(10, 10, 0, 11)], ['early', 'lean', 'lean', 'yes', 'yes']);
  eq('a side with too few entries holds the word back, however far apart the shares', [st(4, 4, 0, 40), st(7, 7, 0, 40), st(8, 8, 0, 40)], ['early', 'lean', 'yes']);
  eq('20 of 28 against 20 of 107 is a suspect; 14 of 20 against 28 of 124 a possible one; 13 of 26 against 27 of 111 too early', [st(20, 28, 20, 107), st(14, 20, 28, 124), st(13, 26, 27, 111)], ['yes', 'lean', 'early']);
  eq('nothing points to a row once 20 are placed, 5 or more on each side, and the share on the mark’s side is no higher, or barely', [st(8, 22, 9, 30), st(8, 20, 8, 20), st(5, 20, 12, 20), st(4, 9, 4, 10), st(2, 4, 10, 30), st(20, 20, 20, 20)], ['no', 'no', 'no', 'early', 'early', 'no']);
  eq('no record, or nothing placed, is too early', [E.standing(null), st(0, 0, 0, 0)], ['early', 'early']);
  // the rows: a suspect comes before a row whose mark fits better but has not been borne out
  { const Z = { kcal: 0, fat: 0, prot: 0, carb: 0, fib: 0, sug: 0, lact: 0, alc: 0 }, K = { a: Object.assign({}, Z, { fat: 1 }), b: Object.assign({}, Z, { fib: 1 }) }, ev = [];
    // 40 days, a meal at noon. Fat: an effect after every meal with 5 g or more. Fibre: 9 g on the last two days with an effect and 1 g before, so its mark fits all but a few and has placed almost nothing.
    for (let i = 0; i < 40; i++) { const d = E.keyAdd('2026-10-01', i), fat = [1, 6, 2, 7][i % 4], hit = fat >= 5; ev.push(meal(d, '12:00', [['a', fat], ['b', i >= 37 && hit ? 9 : 1]]), hit ? fx(d, '13:00', 'head') : none(d)); }
    const R = E.rows(E.index({ roll: 0, ev }, k => K[k], T('2026-11-20', '12:00')), 'meal'), fat = R.find(r => r.b === 'fat'), fib = R.find(r => r.b === 'fib');
    eq('a row whose mark has been borne out is a suspect, and it comes first', [R[0].b, fat.st, fat.rec, fib.st, fib.s.at], ['fat', 'yes', { F: 34, inN: 17, inK: 17, outN: 17, outK: 0 }, 'early', 9]);
    eq('the rows are in the order of their words, then of the share on the wrong side of the mark', R.filter(r => r.s.at != null).map(r => r.st).join(' ').replace(/(\w+)( \1)+/g, '$1'), 'yes early'); }
  eq('a kind whose parent is not in the list stands at its own place; under its parent, the kinds follow in the list’s order', [E.grouped([{ b: 'hist' }, { b: 'lact' }, { b: 'se' }, { b: 'sucr' }]).map(r => r.b), E.grouped([{ b: 'poly' }, { b: 'hist' }, { b: 'sat' }, { b: 'fat' }]).map(r => r.b)], [['hist', 'lact', 'se', 'sucr'], ['fat', 'poly', 'sat', 'hist']]); }

console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `engine: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
