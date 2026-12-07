// The Patch: History compares days fairly, and its sections and the Ask-an-AI packet agree with each other.
// Three weeks of a man aged 31 to 50 doing heavy work are played through the app's own functions, the clock moved for each
// meal, crash report and check-in: coffee every morning, cereal with 2 cups of milk on 7 mornings, two ham sandwiches at
// 12:30, an energy drink at 2 p.m. on 9 days, 8 crashes at 4 p.m. (7 of them on energy-drink days), loose stools on 6
// mornings, beer on weekend evenings. No sweets are ever logged. The days after an energy drink are rated better, so the
// day-after comparison runs the other way from the same-day crashes, as it did for the tester.
//   node tests/patch/history.test.js      (needs Playwright with Chromium)
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0; const same = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) pass++; else { fail++; console.log('FAIL ' + name + '\n     got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want)); } };
const START = '2026-10-26', TODAY = 21;          // a Monday; the three weeks end on Sunday 15 November, and History is read on the 16th
const ED = [1, 2, 3, 5, 8, 10, 13, 16, 19], CRASH = [1, 2, 3, 5, 8, 11, 13, 19], CEREAL = [0, 4, 7, 9, 12, 15, 18], LOOSE = [0, 4, 7, 9, 12, 15];
const LAST = '2026-11-14';                        // the last crash: a Saturday, an energy drink at 2 p.m., four beers at 8:30 p.m.
const seed = lang => ({ lang, ack: true, done: true, mode: 'home', started: new Date(START + 'T05:00:00-06:00').toISOString(),
  a: { goals: ['energy'], fuel: ['coffee', 'energy', 'beer'], cut: ['none'], drinkfreq: 'we', sleep: '6', stool: 'mixed', stoolhow: 'new', crash: ['pm'], morning: ['carbs'], meds: ['none'], bleed: ['none'], crc: 'no', budget_b: '15', budget_c: 'some', allergy: ['none'], safety: ['none'], flags: ['none'] },
  tank: { p: { sex: 'm', age: 'a2', wt: '90', work: 'heavy', life: ['none'] }, day: {} } });

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  // UTC−6 all year, in every time-zone database: Edmonton's own rule for 1 November 2026 depends on how new the browser's data is
  // (Alberta stays on UTC−6 from then in tz 2026e; older data, as in the Chromium CI downloads, falls back to UTC−7 and moves a day)
  const open = async (state, lang, at) => { const ctx = await browser.newContext({ timezoneId: 'America/Regina', locale: lang === 'fr' ? 'fr-CA' : 'en-CA', serviceWorkers: 'block', viewport: { width: 360, height: 780 } }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message)); await page.clock.install({ time: at });
    await page.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('thepatch.v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(state));
    await page.goto(srv.url + '/patch/app/'); await page.waitForFunction(() => typeof suspects === 'function'); return { ctx, page, errors }; };
  const when = (i, hm) => { const [h, m] = hm.split(':').map(Number); return new Date(Date.parse(START + 'T00:00:00-06:00') + i * 864e5 + (h * 60 + m) * 6e4); };   // day i of the three weeks at h:m, UTC−6, whatever Node's own time zone
  try {
    // the three weeks, through the app's own functions
    let { ctx, page, errors } = await open(seed('en'), 'en', when(0, '05:00'));
    await page.evaluate(() => { S.step = QL().length + 1; save(); });
    const at = (i, hm) => page.clock.setSystemTime(when(i, hm));
    const meal = (hm, items) => page.evaluate(([hm, items]) => { meals().push({ id: 'm' + Math.random().toString(36).slice(2), day: dayKey(), at: hm, items }); save(); }, [hm, items]);
    for (let i = 0; i < TODAY; i++) { const weekend = [0, 6].includes(when(i, '12:00').getUTCDay());
      await at(i, '06:30'); await meal('06:30', CEREAL.includes(i) ? { 2873: 1, 1242: 2, 61: 2 } : { 2873: 1, 133: 1 });
      if (LOOSE.includes(i)) { await at(i, '09:00'); await page.evaluate(() => { evs().push({ id: 'e' + Math.random().toString(36).slice(2), day: dayKey(), at: '09:00', k: 'loose' }); save(); }); }
      await at(i, '12:30'); await meal('12:30', { 501975: 2 });
      if (ED.includes(i)) { await at(i, '14:00'); await meal('14:00', { 910004: 1 }); }
      if (CRASH.includes(i)) { await at(i, '16:15');   // the crash report, the way the Crash button opens it, answered with what it pre-ticks
        await page.evaluate(feel => { S.c = { _st: Date.now() }; S.cstep = 1; S.c._at = '16:00'; crashSetDay(dayKey());
          Object.assign(S.c, { cwhen: 'late', cfeel: feel, csleep: S.c.csleep || '6plus', ccaf: 'mid', ccafl: 'pm', calc: '0', cdiff: ['nothing'] }); if (!S.c.cfood) S.c.cfood = ['nothing'];
          S.cstep = cqList().length + 1; logCrash(); save(); }, i === 19 ? ['flat', 'headache'] : ['flat', 'sleepy']); }
      await at(i, '18:00'); await meal('18:00', { 6146: 1, 2506: 1 });
      if (weekend) { await at(i, '20:30'); await meal('20:30', { 2943: 4 }); }
      await at(i, '22:00');
      await page.evaluate(([cr, ed, weekend, after]) => { const k = dayKey(); S.tank.closed[k] = true; const r = rates()[k] || (rates()[k] = {});
        Object.assign(r, { e: cr ? 2 : after ? 5 : 3, s: 6.5, cf: ed ? 'pm' : 'am', al: weekend ? 'mid' : '0', ed: ed ? '1' : '0', fin: true, at: Date.now(), firstAt: Date.now() }); r.fl = r.fl || {}; if (cr) r.fl.cr = true; save(); }, [CRASH.includes(i), ED.includes(i), weekend, ED.includes(i - 1)]); }
    await at(TODAY, '10:00');
    // a listing from before this version: sweets, "not cleared"
    await page.evaluate(() => { S.hints = { flag: { sweets: { o: 'crash', first: '2026-10-31', last: '2026-11-15' } } }; save(); });
    const state = await page.evaluate(() => localStorage.getItem('thepatch.v1'));
    same('[setup] the crash reports pre-ticked “something sweet” for the energy drink on its 7 crash days', await page.evaluate(() => S.crashes.filter(x => x.answers.cfood.includes('sweet')).length), 7);
    same('[setup] no sweets in the food log', await page.evaluate(() => Object.values(tlog()).some(m => famById('sweets').ids.some(id => m[id] > 0))), false);

    // 1. a lead built from the crash report's ticks: they exist only on crash days, so sweets would be "with" on every crash day
    const sus = await page.evaluate(() => suspects().map(s => [s.f.id, s.o, s.kind, s.wy, s.wn, s.oy, s.on]));
    same('1. sweets are not a suspect: nothing sweet was logged, only the crash reports named it', sus.some(s => s[0] === 'sweets'), false);
    same('1. energy drinks are, from the food log and the check-in: crashes on 7 of 9 days with, 1 of 12 without', sus.find(s => s[0] === 'edrinks'), ['edrinks', 'crash', 'lead', 7, 9, 1, 12]);
    same('1. the crash report itself keeps its ticks; only the comparison leaves them out', await page.evaluate(() => crashCats('2026-10-27').includes('sweet')), true);
    same('1. sweets logged on those same days are still found: the food log is read the same way on every day', await page.evaluate(() => { const keep = S.tank.meals.slice();
      for (const k of ['2026-10-27', '2026-10-28', '2026-10-29', '2026-10-31', '2026-11-03', '2026-11-08', '2026-11-14']) meals().push({ id: 'x' + k, day: k, at: '14:05', items: { 4186: 1 } }); syncMeals();
      const s = suspects().find(x => x.f.id === 'sweets'); S.tank.meals = keep; syncMeals(); return s ? [s.kind, s.wy, s.wn, s.oy, s.on] : null; }), ['lead', 7, 7, 1, 14]);
    await ctx.close();

    for (const lang of ['en', 'fr']) { const fr = lang === 'fr', T = `[${lang}] `; const st = JSON.parse(state); st.lang = lang;
      ({ ctx, page, errors } = await open(st, lang, when(TODAY, '10:00')));
      const hist = await page.evaluate(() => { S.mode = 'pat'; render(); return document.getElementById('app').innerText; });
      same(T + '1. History doesn’t name sweets — neither as a lead nor as listed before and not cleared', hist.includes(fr ? 'Sucreries et boissons sucrées' : 'Sweets and sugary drinks'), false);
      same(T + '1. it names energy drinks with their counts', hist.includes(fr ? 'Boissons énergisantes — des crashs 7 jours sur les 9 avec, et 1 sur les 12 sans.' : 'Energy drinks — crashes on 7 of the 9 days with it, and 1 of the 12 days without.'), true);
      // 2. the sections agree: a suspect isn't watched again in another window, and the hours before says why it's quiet
      const watch = await page.evaluate(() => [...document.querySelectorAll('ul.watch li b')].map(b => b.innerText));
      same(T + '2. “Also watching” doesn’t watch energy drinks again, which are a suspect above', watch.some(w => /energy drink|boissons? énergisantes?/i.test(w)), false);
      const calm = await page.evaluate(() => { const keep = S.tank.ev; S.tank.ev = []; syncEv(); render(); const t = document.getElementById('app').innerText; S.tank.ev = keep; syncEv(); render(); return t; });
      same(T + '2. with nothing standing out below a suspect, the patterns say “nothing else”, not that the suspects aren’t lining up', [calm.includes(fr ? 'Rien d’autre ne ressort encore en 21 jours.' : 'Nothing else stands out yet in 21 days.'), /suspects aren’t lining up|suspects habituels ne s’alignent pas/.test(calm)], [true, false]);
      same(T + '2. the hours before says what’s already a suspect isn’t counted again there', hist.includes(fr ? 'Rien de nouveau ne ressort encore — ce qui est déjà dans les suspects plus haut n’est pas recompté ici.' : 'Nothing new stands out yet — what’s already in Suspects above isn’t counted again here.'), true);
      // 3. two ham sandwiches 3.5 hours before are a meal with protein
      same(T + '3. every crash report after the sandwiches pre-ticked “a real meal with protein”', await page.evaluate(() => S.crashes.every(x => x.answers.cfood.includes('protein'))), true);
      const read = await page.evaluate(() => crashText());
      same(T + '3. the read doesn’t say the stomach was empty', /empty stomach|estomac vide/.test(read), false);
      // 4. stools "all over the place": psyllium evens them out; the loose-stool reason is for loose stools
      const one = await page.evaluate(() => { const a = oneThing(buildPatch()).w; S.a.stool = 'loose'; const b = oneThing(buildPatch()).w; S.a.stool = 'mixed'; return [a, b]; });
      same(T + '4. “all over the place” gets its own reason', [one[0].includes(fr ? 'Des selles qui passent de molles à dures' : 'Stools that swing between loose and hard'), /magnesium|magnésium/.test(one[0])], [true, false]);
      same(T + '4. loose stools keep theirs', one[1].includes(fr ? 'Les selles molles emportent le magnésium et le potassium.' : 'Loose stools take magnesium and potassium with them.'), true);
      // 5. Ask an AI: the crash report being read is from Saturday, two days ago, and its read is the one the crash log kept
      const pk = await page.evaluate(() => { const x = S.crashes[S.crashes.length - 1]; return { packet: packetText(), logged: P2(MECH()[x.top].t), day: x.day }; });
      same(T + '5. the packet names the crash’s day, not “today”', [pk.packet.includes(fr ? `== LE CRASH DU ${LAST} 16:00 (mes propres réponses) ==` : `== THE CRASH ON ${LAST} 16:00 (my own answers) ==`), /TODAY’S CRASH|CRASH D’AUJOURD’HUI/.test(pk.packet)], [true, false]);
      same(T + '5. its read gives the cause the crash log gave (the beers came after the crash)', [pk.day, pk.packet.split(fr ? '== LA LECTURE DE L’APP ==' : '== THE APP’S READ OF IT ==')[1].split('\n').slice(0, 3).join(' ').includes(pk.logged)], [LAST, true]);
      const ai = await page.evaluate(() => { S.mode = 'ai'; render(); return document.getElementById('app').innerText; });
      same(T + '5. Ask an AI’s list of what’s attached says which day too', /today’s crash|crash d’aujourd’hui/.test(ai), false);
      same(T + 'no script error', errors, []); await ctx.close(); }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `patch history: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
