// Threshold Log: the days it shares with the other v3ktor.org tools on the same phone (0.6.0).
// Off until the person turns it on: nothing is written. Turned on from the menu, the app writes its own key and no other tool's;
// what it writes is recounted here from the made-up person's entries: meal times, each effect with its group and time, the
// "No effects today" taps, and the day's amount of each compound. An effect written in the person's own words goes in as 'own':
// the words, and every food name, stay out. Turning it off, or erasing everything, removes the key. A backup never switches it on.
//   node tests/threshold/share.test.js      (needs Playwright with Chromium)
'use strict';
const { ZONE } = require('../lib/zone.js');
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const O = require('./oracle.js'), P = require('./people.js'), { build, engine } = require('./state.js');
const ROOT = path.join(__dirname, '..', '..'), KEY = 'v3k.threshold.v1', SLOT = 'v3k.slot.threshold.v1', E = engine();
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } }
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 280) + '\n     want ' + JSON.stringify(want).slice(0, 280));

(async () => {
  const table = O.loadTable(), srv = await serve(ROOT), base = srv.url, browser = await chromium.launch();
  try {
    for (const [who, lang] of [['varied', 'en'], ['steady', 'fr']]) {
      const person = who === 'varied' ? P.varied(table) : P.steady(), B = build(person, table, lang), T = `[${who}, ${lang}] `;
      const ctx = await browser.newContext({ viewport: { width: 320, height: 720 }, locale: lang === 'fr' ? 'fr-CA' : 'en-CA', timezoneId: ZONE, reducedMotion: 'reduce', serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message)); await page.clock.setFixedTime(person.now);
      await page.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('v3k.threshold.v1', s); localStorage.setItem('v3k.days.v1', '{"2026-01-01":{"patch":{"v":1}}}'); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(B.state));
      await page.goto(base + '/threshold/app/'); await page.waitForSelector('#topbar .in');
      const store = () => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
      const slot = async () => { const s = (await store())[SLOT]; return s ? JSON.parse(s) : null; };

      // off until asked
      await page.evaluate(() => save());
      ok(T + 'off until asked: no summary is written', (await slot()) === null && (await page.evaluate(() => S.share)) === false);

      // the menu has the entry; its screen says what goes in and what stays, and has the switch
      await page.click('[data-act=menu]'); await page.click('[data-act=share]');
      const txt = await page.locator('#sheet').innerText();
      ok(T + 'the screen says what goes in and what stays here', (lang === 'fr' ? /Ce qui y va/.test(txt) && /Ce qui reste ici/.test(txt) && /Le partage est désactivé/.test(txt) : /What goes in/.test(txt) && /What stays here/.test(txt) && /Sharing is off/.test(txt)), txt);
      ok(T + 'the screen says what it is for, and that turning it on later loses nothing', lang === 'fr' ? /À quoi ça sert/.test(txt) && /ne fait rien perdre/.test(txt) : /What it’s for/.test(txt) && /loses nothing/.test(txt), txt);
      ok(T + 'the screen fits a 320-pixel phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.click('[data-act=sharetoggle]');
      const s = await slot(), st = await page.evaluate(() => JSON.parse(JSON.stringify(S)));
      ok(T + 'turned on: the summary is written, and the switch says so', !!s && st.share === true && await page.locator('[data-act=sharetoggle]').getAttribute('aria-pressed') === 'true');
      same(T + 'its header: version, app, the hour the day starts', [s.v, s.app, s.roll, typeof s.t, typeof s.tz], [1, 'threshold-log', st.roll || 0, 'number', 'number']);
      { const t2 = await page.locator('#sheet').innerText(), n = Object.keys(s.days).length, m = Object.values(s.days).reduce((a, d) => a + d.meals.length, 0);
        ok(T + 'once on, the screen counts what is shared now', t2.includes(lang === 'fr' ? n + '\u00a0jours, ' + m + '\u00a0repas' : n + ' days, ' + m + ' meals'), t2.slice(-200));
        await page.click('[data-act=shareshow]'); const raw = await page.locator('#sheet textarea.out').inputValue();
        same(T + '“Show exactly what is shared” shows the summary itself', JSON.parse(raw), s); }
      same(T + 'no other tool’s key was touched', (await store())['v3k.days.v1'], '{"2026-01-01":{"patch":{"v":1}}}');

      // recount, from the entries, with the engine the app ships
      const food = await page.evaluate(() => { const o = {}; for (const e of S.ev) if (e.k === 'meal') for (const it of e.items) o[it.key] = food(it.key); return o; });
      const I = E.index(st, k => food[k], person.now), today = E.dayKey(person.now, st.roll), from = E.keyAdd(today, -179), keys = I.keys.filter(k => k >= from && k <= today);
      same(T + 'one entry per day with anything reported, over the last 180 days', Object.keys(s.days).sort(), keys);
      const r3 = x => +Number(x).toPrecision(3), AM = ['kcal', 'fat', 'prot', 'cplx', 'sug', 'lact', 'fib', 'alc', 'hist', 'histUnk'].concat(E.COMPS);
      const psy = new Set(['dep', 'lowen', 'nomot', 'angry', 'edgy']), grp = c => c.startsWith('o:') ? (st.own.psy.includes(c.slice(2)) ? 'psy' : 'phys') : psy.has(c) ? 'psy' : 'phys';
      let bad = [], nOwn = 0, nFx = 0, nMeals = 0, nNone = 0;
      for (const k of keys) { const d = I.D[k], w = { meals: d.meals.map(m => m.e.t), fx: d.fx.map(e => [e.c.startsWith('o:') ? 'own' : e.c, grp(e.c), e.t]), none: !!d.none, closed: !!d.closed, am: {}, noNum: r3(d.tot.noNum || 0) };
        for (const c of AM) if (d.tot[c] > 0) w.am[c] = r3(d.tot[c]);
        if (JSON.stringify(s.days[k]) !== JSON.stringify(w)) bad.push(k); nOwn += w.fx.filter(f => f[0] === 'own').length; nFx += w.fx.length; nMeals += w.meals.length; nNone += w.none ? 1 : 0; }
      same(T + `every day equals a recount (${keys.length} days, ${nMeals} meals, ${nFx} effects, ${nNone} “no effects”)`, bad, []);
      ok(T + 'the made-up person has meals, effects, an effect in their own words and a “no effects” day to share', nMeals > 50 && nFx > 3 && nNone > 0 && nOwn > 0, [nMeals, nFx, nNone, nOwn]);

      // what stays out
      const raw = (await store())[SLOT], names = Object.values(food).filter(Boolean).flatMap(f => f.n || []).filter(n => n && n.length > 3), words = st.own.phys.concat(st.own.psy);
      ok(T + 'no food name is in the summary', !names.some(n => raw.includes(n)), names.find(n => raw.includes(n)));
      ok(T + 'the person’s own words for an effect are not in it', words.length > 0 && !words.some(w => raw.includes(w)), words.find(w => raw.includes(w)));
      ok(T + 'nor a food’s key, a list, a conclusion or the answers about the person', !/"f\d+"|"L?c\d+"|"list"|"concl"|"custom"|"p":/.test(raw));

      // a new entry is in the summary at once
      const before = Object.keys(s.days).length;
      await page.evaluate(t => { S.ev.push({ id: 'zz1', k: 'fx', t, c: 'head' }); save(); }, person.now - 60e3);
      const s2 = await slot(); ok(T + 'a new effect is in the summary on the next save', s2.days[today] && s2.days[today].fx.some(f => f[0] === 'head' && f[2] === person.now - 60e3) && Object.keys(s2.days).length >= before);

      // a backup made with sharing on does not switch it on elsewhere
      const backup = await page.evaluate(() => JSON.stringify({ app: 'threshold-log', ver: VER, saved: new Date().toISOString(), state: S }));
      await page.click('[data-act=sharetoggle]');
      ok(T + 'turned off: the key is removed', (await slot()) === null && (await page.evaluate(() => S.share)) === false);
      await page.evaluate(b => { closeSheet(); parseBackup(b); }, backup); await page.click('[data-act=dorestore]');
      ok(T + 'a backup made with sharing on does not switch it on: this phone keeps its own choice', (await page.evaluate(() => S.share)) === false && (await slot()) === null);

      // erased with everything else
      await page.evaluate(() => { S.share = true; save(); }); ok(T + '(sharing back on for the next check)', (await slot()) !== null);
      await page.evaluate(() => eraseAll());
      ok(T + 'erasing everything removes the summary too', (await slot()) === null);
      same(T + 'no script error', errors, []);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `share: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
