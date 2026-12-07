// The V3KTOR instrument shares v3ktor.org with the other tools, so it shares their browser storage and their offline caches. In a
// real browser, English and French: installing its offline copy (and updating it) clears only its own old caches, never another
// tool's; importing a V3KTOR backup replaces only V3KTOR's tc_ keys and leaves every other tool's saved entries as they were.
//   node tests/v3ktor/neighbours.test.js      (needs Playwright with Chromium)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0;
const same = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) pass++; else { fail++; console.log('FAIL ' + name + '\n     got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want)); } };
const OTHERS = { 'thepatch.v1': '{"a":{"sleep":"6"}}', 'v3k.profile.v1': '{"sex":"m"}', 'v3k.gut.v1': '{"route":"fast"}', 'v3k.library.v1': '{"seen":{}}', 'sollumapp.v1': '{"sessions":[]}', 'v3k.threshold.v1': '{"meals":[]}' };
const CACHES = ['library-0.39.1-58511f2d', 'thepatch-1.2.63-fc346992', 'foodtriallog-1.5.1-8ec90dea', 'ftlfr-1.5.1-62c8c1f8', 'sollumapp-0.6.12-d41806b3', 'thresholdlog-0.5.3-f526aaf7'];

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'v3k-'));
  try {
    for (const [lang, at, cache] of [['en', '/v3ktor/app/', 'instrument'], ['fr', '/v3ktor/fr/app/', 'instrumentfr']]) {
      const T = `[${lang}] `, ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      // the other tools were here first: their saved entries, their offline copies, and an older copy of this one
      await page.goto(srv.url + '/404.html');
      await page.evaluate(async ([others, names, old]) => { for (const k in others) localStorage.setItem(k, others[k]); for (const n of names.concat([old])) { const c = await caches.open(n); await c.put('/x-' + n, new Response(n)); } }, [OTHERS, CACHES, `${cache}-0.9+0000000-00000000`]);
      await page.goto(srv.url + at); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(1500);
      const names = await page.evaluate(() => caches.keys());
      same(T + 'its offline copy is installed', names.filter(n => n.startsWith(cache + '-') && !n.includes('+0000000')).length, 1);
      same(T + 'its own older copy is cleared', names.includes(`${cache}-0.9+0000000-00000000`), false);
      same(T + 'every other tool’s offline copy is still there', CACHES.filter(c => !names.includes(c)), []);
      // a backup from v3ktor.app comes in
      const backup = path.join(tmp, `backup-${lang}.json`);
      fs.writeFileSync(backup, JSON.stringify({ app: 'V3KTOR', schema: 2, lang, keys: { tc_en_v3: '[]', tc_fr_v3: '[]', tc_settings_v3: '{}', tc_marker: 'from v3ktor.app' } }));
      await page.evaluate(() => localStorage.setItem('tc_left_from_before', 'x'));
      await page.setInputFiles('#import-file', backup); await page.waitForTimeout(500);
      await page.locator('button:visible').filter({ hasText: /^\s*(ok|importer|confirmer)\s*$/i }).last().click();
      await page.waitForTimeout(2500);
      const after = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
      same(T + 'the backup’s V3KTOR keys are in, and its old ones replaced', [after.tc_marker, after.tc_left_from_before], ['from v3ktor.app', undefined]);
      same(T + 'every other tool’s saved entries are as they were', Object.fromEntries(Object.keys(OTHERS).map(k => [k, after[k]])), OTHERS);
      same(T + 'no script error', errors, []);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`v3ktor neighbours: ${fail ? fail + ' FAILED, ' : 'all '}${pass}${fail ? ' passed' : ' checks passed'}`);
  process.exit(fail ? 1 : 0);
})();
