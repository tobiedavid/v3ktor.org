// Sollum: the optional PIN, the backup that never carries it, and the request to keep the data.
//   node tests/sollum/lock.test.js      (needs Playwright with Chromium)
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0; const same = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) pass++; else { fail++; console.log('FAIL ' + name + '\n     got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want)); } };
(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const lang of ['en', 'fr']) {
      const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 320, height: 700 } }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(l => { try { if (!localStorage.getItem('sollum.v1')) localStorage.setItem('v3ktor-lang', l); } catch (e) {}
        window.__persist = 0; try { Object.defineProperty(navigator, 'storage', { value: { persist: () => { window.__persist++; return Promise.resolve(true); } }, configurable: true }); } catch (e) {} }, lang);
      await page.goto(srv.url + '/sollum/app/'); await page.waitForFunction(() => typeof openPinSheet === 'function');
      const T = lang === 'fr' ? { locked: 'Sollum est verrouillé', wrong: 'Mauvais NIP.', digits: '4 à 8 chiffres.', differ: 'Les deux ne sont pas pareils.' } : { locked: 'Sollum is locked', wrong: 'Wrong PIN.', digits: '4 to 8 digits.', differ: 'The two don’t match.' };
      same(lang + ': the first save asks the browser to keep the data, once', await page.evaluate(() => { save(); save(); return window.__persist; }), 1);
      // set a PIN from Settings
      await page.evaluate(() => { act('go', 'settings'); }); await page.click('[data-act="pin"]');
      await page.fill('#pinA', '12'); await page.fill('#pinB', '12'); await page.click('#pinSave');
      same(lang + ': a PIN under 4 digits is refused', await page.textContent('#pinSMsg'), T.digits);
      await page.fill('#pinA', '1234'); await page.fill('#pinB', '1235'); await page.click('#pinSave');
      same(lang + ': two different entries are refused', await page.textContent('#pinSMsg'), T.differ);
      await page.fill('#pinB', '1234'); await page.click('#pinSave'); await page.waitForFunction(() => !!store.lock);
      same(lang + ': the PIN itself is not kept, only a salted hash', await page.evaluate(() => [Object.values(store.lock).some(v => String(v) === '1234'), typeof store.lock.h, store.lock.h.length > 8]), [false, 'string', true]);   // no stored value is the PIN (the random salt and hash can hold the digits 1234 by chance, so the text isn't searched)
      same(lang + ': a backup does not carry the PIN', await page.evaluate(() => 'lock' in JSON.parse(exportJSON())), false);
      same(lang + ': still open in the session that set it', await page.evaluate(() => isLocked()), false);
      // a fresh open is locked, and nothing of the app shows
      await page.evaluate(() => { store.setup.note = 'PRIVATE-NOTE'; save(); }); await page.reload(); await page.waitForSelector('#pinIn');
      same(lang + ': opening again shows the lock and nothing else', await page.evaluate(() => [document.querySelector('#app h2').textContent, document.body.innerText.includes('PRIVATE-NOTE'), !!document.querySelector('.menuBtn')]), [T.locked, false, false]);
      same(lang + ': the lock fits 320 pixels', await page.evaluate(() => document.documentElement.scrollWidth <= 320), true);
      await page.fill('#pinIn', '0000'); await page.click('#pinGo'); await page.waitForFunction(() => document.getElementById('pinMsg').textContent !== '');
      same(lang + ': a wrong PIN stays locked', [await page.textContent('#pinMsg'), await page.evaluate(() => isLocked())], [T.wrong, true]);
      await page.fill('#pinIn', '1234'); await page.press('#pinIn', 'Enter'); await page.waitForFunction(() => !isLocked());
      same(lang + ': the right PIN opens it', await page.evaluate(() => !!document.querySelector('.menuBtn')), true);
      // away for more than two minutes: locked again
      await page.evaluate(() => { lockHidAt = Date.now() - 130000; document.dispatchEvent(new Event('visibilitychange')); });
      same(lang + ': back after more than two minutes away, it is locked again', await page.evaluate(() => isLocked()), true);
      // restoring a backup made elsewhere keeps this phone's PIN
      await page.evaluate(() => { unlocked = true; const o = cleanBackup(Object.assign(JSON.parse(exportJSON()), { lock: { s: 'x', h: 'someone-else' } })); window.__kept = !('lock' in o); });
      same(lang + ': a PIN inside a backup file is dropped', await page.evaluate(() => window.__kept), true);
      // forgot: two taps erase, and the app opens empty
      await page.reload(); await page.waitForSelector('#pinForgot'); await page.click('#pinForgot');
      same(lang + ': the first tap on Forgot only warns', await page.evaluate(() => [isLocked(), !!localStorage.getItem('sollum.v1') && !!JSON.parse(localStorage.getItem('sollum.v1')).lock]), [true, true]);
      await page.click('#pinForgot'); await page.waitForFunction(() => !isLocked());
      same(lang + ': the second erases the data and the PIN', await page.evaluate(() => [!!store.lock, store.setup.note || '', store.sessions.length]), [false, '', 0]);
      // remove a PIN
      await page.evaluate(() => { act('go', 'settings'); }); await page.click('[data-act="pin"]'); await page.fill('#pinA', '4321'); await page.fill('#pinB', '4321'); await page.click('#pinSave'); await page.waitForFunction(() => !!store.lock);
      await page.click('[data-act="pin"]'); await page.click('#pinDel'); await page.waitForFunction(() => !store.lock);
      await page.reload(); await page.waitForFunction(() => typeof isLocked === 'function');
      same(lang + ': with the PIN removed it opens without asking', await page.evaluate(() => [isLocked(), !!document.getElementById('pinIn')]), [false, false]);
      same(lang + ': no script error', errors, []); await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `sollum lock: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
