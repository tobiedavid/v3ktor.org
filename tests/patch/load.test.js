// The Patch: the day's load, one optional tap in the daily check-in (1.3.1).
// Shown on every check-in, in both languages, as three choices (light, usual, heavy). A tap records it, the same tap clears it.
// It never blocks finishing the day: a day with every other answer and no load counts like before. Once the day is finished,
// its line says the load; the text for an AI says it; with sharing on, the day summary carries it as a word, and without an
// answer carries nothing (never "light"). 320 pixels.
//   node tests/patch/load.test.js      (needs Playwright with Chromium)
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..'), DAYS = 'v3k.days.v1';
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } }
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 300) + '\n     want ' + JSON.stringify(want).slice(0, 300));
// a phone that has used The Patch (one day rated five days back), so the home screen shows the check-in
const back5 = () => { const d = new Date(Date.now() - 5 * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const seed = lang => ({ lang, ack: true, mode: 'home', tstep: 99, share: true, a: { safety: ['none'] }, crashes: [], tank: { p: { sex: 'm', age: 'a2' }, day: {}, log: {}, rate: { [back5()]: { e: 3, s: 7.5, cf: 'am', al: '0', fin: true } }, roll: 4, view: 'today' } });

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const lang of ['en', 'fr']) { const fr = lang === 'fr', T = `[${lang}] `;
      const ctx = await browser.newContext({ viewport: { width: 320, height: 900 }, locale: fr ? 'fr-CA' : 'en-CA', serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('thepatch.v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(seed(lang)));
      await page.goto(srv.url + '/patch/app/'); await page.waitForSelector('#topbar');
      // the day screen for yesterday: a past day, so "counts" can be checked
      const k = await page.evaluate(() => { const k = keyAdd(dayKey(), -1); S.mode = 'day'; S.daySel = k; rEdit = null; render(); return k; });
      await page.waitForSelector('#checkin');
      const q = page.locator('#checkin .rq', { hasText: fr ? 'La journée était lourde?' : 'How heavy was the day?' });
      same(T + 'the question is on the check-in, with three choices', [await q.count(), await q.locator('[data-rq="ld"]').allInnerTexts()], [1, fr ? ['légère', 'habituelle', 'lourde'] : ['light', 'usual', 'heavy']]);
      ok(T + 'it says it can be skipped', /tu peux passer|you can skip it/.test(await q.innerText()));
      ok(T + 'it fits a 320-pixel phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      // answer everything else and finish without it
      for (const [id, v] of [['e', '3'], ['s', '7.5'], ['cf', 'am'], ['al', '0']]) await page.click(`#checkin [data-rq="${id}"][data-rv="${v}"]`);
      await page.click(`#checkin [data-rfin="${k}"]`);
      same(T + 'a day finished without it counts like before', await page.evaluate(k => [answered(k), rates()[k].ld === undefined], k), [true, true]);
      const T0 = await page.evaluate(d => JSON.parse(localStorage.getItem(d) || '{}'), DAYS);
      same(T + 'no answer: the summary carries no load (never "light")', [!!(T0[k] && T0[k].patch), T0[k] && 'load' in T0[k].patch], [true, false]);
      // change the day: tap heavy, then finish again
      await page.evaluate(k => { rEdit = k; render(true); }, k);
      await page.click(`#checkin [data-rq="ld"][data-rv="h"]`);
      same(T + 'a tap records it, and its button shows pressed', [await page.evaluate(k => rates()[k].ld, k), await page.getAttribute('#checkin [data-rq="ld"][data-rv="h"]', 'aria-pressed')], ['h', 'true']);
      await page.click(`#checkin [data-rq="ld"][data-rv="h"]`);
      same(T + 'the same tap clears it', await page.evaluate(k => rates()[k].ld === undefined, k), true);
      await page.click(`#checkin [data-rq="ld"][data-rv="h"]`); await page.click(`#checkin [data-rfin="${k}"]`);
      same(T + 'finished with it: still counts', await page.evaluate(k => answered(k), k), true);
      ok(T + 'the finished day’s line says the load', (fr ? /charge\s*:\s*lourde/ : /load: heavy/).test(await page.locator('#checkin').innerText()), await page.locator('#checkin').innerText());
      const T1 = await page.evaluate(d => JSON.parse(localStorage.getItem(d) || '{}'), DAYS);
      same(T + 'the shared summary carries it as a word', T1[k].patch.load, 'heavy');
      ok(T + 'the text for an AI says it', (fr ? /charge\s*:\s*lourde/ : /load: heavy/).test(await page.evaluate(() => patternsText())));
      same(T + 'no script error', errors, []); await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `patch load: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
