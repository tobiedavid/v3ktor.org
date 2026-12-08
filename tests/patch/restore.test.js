// The Patch: the restore screen shows a backup's date without letting the file put anything else on the page.
// A backup is a file someone can be handed. Its "saved" field is shown before the person agrees to restore, so a doctored
// file must not be able to add markup there: not as text, and not as a list (a list has slice() too, and used to go through whole).
//   node tests/patch/restore.test.js      (needs Playwright with Chromium)
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0; const same = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) pass++; else { fail++; console.log('FAIL ' + name + '\n     got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want)); } };
(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 360, height: 780 } }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('thepatch.v1', JSON.stringify({ lang: 'en', ack: true, done: true, mode: 'home', a: {} })); });
    await page.goto(srv.url + '/patch/app/'); await page.waitForFunction(() => typeof parseBackup === 'function');
    const BAD = '<img src=x onerror="window.__ran=1"><b id="planted">x</b>';
    const show = saved => page.evaluate(saved => { window.__ran = 0; parseBackup(JSON.stringify({ app: 'the-patch', saved, state: { a: {} } }));
      const sheet = document.getElementById('sheetTitle').parentElement; return { text: sheet.innerText, planted: !!sheet.querySelector('#planted, img'), }; }, saved);
    let r = await show('2026-12-08T10:00:00.000Z');
    same('an ordinary backup shows its date', [/It’s from 2026-12-08\./.test(r.text), r.planted], [true, false]);
    r = await show([BAD]);
    same('a list in place of the date adds nothing to the page', r.planted, false);
    r = await show(BAD);
    same('markup in place of the date adds nothing to the page', r.planted, false);
    r = await show({ slice: 'x' });
    same('an object in place of the date is shown as text and breaks nothing', r.planted, false);
    await page.waitForTimeout(200);
    same('nothing from the file ran', await page.evaluate(() => window.__ran), 0);
    same('no script error', errors, []); await ctx.close();
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `patch restore: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
