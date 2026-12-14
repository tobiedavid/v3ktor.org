// Threshold Log: emulsifiers and thickeners (0.7.0). Four lines of the "Added" family, counted in portions and kept apart:
// cellulose gum (CMC), polysorbate 80, carrageenan, and other gums or emulsifiers. The table tags foods by their kind, from what
// such a food usually holds; no table food carries polysorbate 80, which comes only from a label. The label form names each of
// the four; a label food carries what was ticked, and its meals count it. Each line's sheet says what it is, how the body deals
// with it, and that brands differ. Both languages, 320 pixels.
//   node tests/threshold/additives.test.js      (needs Playwright with Chromium)
'use strict';
const { ZONE } = require('../lib/zone.js');
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const P = require('./people.js'), O = require('./oracle.js'), { build, engine } = require('./state.js');
const ROOT = path.join(__dirname, '..', '..'), E = engine(), FOUR = ['cmc', 'psb', 'carr', 'emul'];
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } }
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 300) + '\n     want ' + JSON.stringify(want).slice(0, 300));

// the engine
same('the four are lines of the “added” family', E.FAMS.find(f => f[0] === 'added')[1].slice(4), FOUR);
same('counted in portions', FOUR.map(k => E.TAGS.includes(k) && E.COMPS.includes(k)), [true, true, true, true]);

(async () => {
  const table = O.loadTable(), srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const lang of ['en', 'fr']) { const fr = lang === 'fr', T = `[${lang}] `;
      const person = P.steady(), B = build(person, table, lang);
      const ctx = await browser.newContext({ viewport: { width: 320, height: 720 }, locale: fr ? 'fr-CA' : 'en-CA', timezoneId: ZONE, reducedMotion: 'reduce', serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message)); await page.clock.setFixedTime(person.now);
      await page.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('v3k.threshold.v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(B.state));
      await page.goto(srv.url + '/threshold/app/'); await page.waitForSelector('#topbar .in');

      // the table
      const tags = await page.evaluate(F => { const o = {}; for (const f of FOODS) { const t = F.filter(k => f.c && f.c[k]); if (t.length) o[f.n[0]] = t; } return o; }, FOUR);
      same(T + 'ice cream: carrageenan and other gums', tags['Ice cream'], ['carr', 'emul']);
      same(T + 'the ready-to-drink protein shake: cellulose gum, carrageenan and other gums', tags['Protein shake, ready-to-drink'], ['cmc', 'carr', 'emul']);
      same(T + 'deli ham and chocolate milk: carrageenan', [tags['Deli ham'], tags['Chocolate milk']], [['carr'], ['carr']]);
      same(T + 'no table food carries polysorbate 80', Object.values(tags).filter(t => t.includes('psb')).length, 0);
      same(T + '24 table foods carry one of the four', Object.keys(tags).length, 24);
      const whole = ['Beef, lean steak or roast (sirloin, round)', 'Milk, 2%', 'Gouda', 'Cheddar', 'Potato, boiled or baked', 'White rice', 'Oats, quick or large flake (dry)', 'Sardines, canned', 'Shrimp', 'Apple', 'Banana'];
      same(T + 'the whole foods checked are in the table', await page.evaluate(W => W.filter(n => !FOODS.some(f => f.n[0] === n)), whole), []);
      ok(T + 'whole foods carry none', whole.every(n => !tags[n]), JSON.stringify(whole.filter(n => tags[n])));
      same(T + 'two portions of ice cream count two of each it carries', await page.evaluate(() => { const a = E.amounts(FOODS.find(x => x.n[0] === 'Ice cream'), 2); return [a.carr, a.emul, a.cmc || 0, a.psb || 0]; }), [2, 2, 0, 0]);

      // the label form names each of the four
      await page.evaluate(() => { UI.lb = {}; labelSheet(); });
      const ticks = await page.locator('#sheet [data-act="lbt"]').allInnerTexts();
      same(T + 'the label form has eight ticks, the four by name', ticks.slice(4), fr ? ['Gomme de cellulose (CMC)', 'Polysorbate 80', 'Carraghénane', 'Autres gommes ou émulsifiants'] : ['Cellulose gum (CMC)', 'Polysorbate 80', 'Carrageenan', 'Other gums or emulsifiers']);
      ok(T + 'it says what “other gums or emulsifiers” covers', /lecithin, mono- and diglycerides, xanthan|lécithine, mono- et diglycérides, xanthane/.test(await page.locator('#sheet').innerText()));
      ok(T + 'the label form fits a 320-pixel phone', await page.evaluate(() => [...document.querySelectorAll('#sheet *')].every(e => e.getBoundingClientRect().right <= innerWidth + 1)));
      for (const [k, v] of [['n', 'Test shake'], ['kcal', '160'], ['fat', '3'], ['carb', '20'], ['prot', '10']]) await page.fill(`#sheet [data-in="lb"][data-k="${k}"]`, v);
      await page.click('#sheet [data-act="lbt"][data-k="cmc"]'); await page.click('#sheet [data-act="lbt"][data-k="psb"]');
      await page.click('#sheet [data-act="lbsave"]');
      const c = await page.evaluate(() => S.custom.find(x => x.n === 'Test shake'));
      same(T + 'a label food carries what was ticked', c && c.t, ['cmc', 'psb']);
      same(T + 'and its portions count them', await page.evaluate(id => { const a = E.amounts(food('L' + id), 3); return [a.cmc, a.psb, a.carr || 0]; }, c.id), [3, 3, 0]);
      same(T + 'a tick that isn’t one of the eight is dropped when read back', await page.evaluate(() => clean({ custom: [{ id: 'c1', n: 'x', t: ['cmc', 'bogus', 'carr'] }] }).custom[0].t), ['cmc', 'carr']);

      // each line's sheet
      for (const k of FOUR) {
        await page.evaluate(k => { UI.cp = k; compSheet(); }, k);
        const t = await page.locator('#sheet').innerText();
        ok(T + k + ': its sheet says what it is, how the body deals with it, and that brands differ', (fr ? /Comment le corps l’élimine/ : /How the body clears it/).test(t) && (fr ? /ça varie selon la marque/ : /brands differ/).test(t), t.slice(0, 400));
      }
      same(T + 'no script error', errors, []); await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `threshold additives: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
