// Food Trial Log 1.6.2: after the first mushy or watery stool (full report or one tap), a note says a stool soon after eating is mostly
// older food, with a link to The Library. Once, until "Got it"; not after a formed stool. English and French.
//   node tests/gut/stool-note.test.js      (needs Playwright with Chromium)
'use strict';
const { ZONE } = require('../lib/zone.js');
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..'), FIX = path.join(__dirname, '..', 'fixtures');
let pass = 0, fail = 0; const ok = (name, c, d) => { if (c) pass++; else { fail++; console.log('FAIL ' + name + (d ? '\n     ' + String(d).slice(0, 300) : '')); } };
(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try { for (const [lang, url, file] of [['en', '/gut/app/', 'gut-day-9.json'], ['fr', '/gut/fr/app/', 'gut-fr-day-9.json']]) {
    const fx = JSON.parse(fs.readFileSync(path.join(FIX, file), 'utf8')), T = `[${lang}] `;
    const ctx = await browser.newContext({ viewport: { width: 320, height: 700 }, locale: lang === 'fr' ? 'fr-CA' : 'en-CA', timezoneId: ZONE, reducedMotion: 'reduce', serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.clock.setFixedTime(new Date(2026, 9, 29, 8, 0)); await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [fx.key, JSON.stringify(fx.state)]);
    await page.goto(srv.url + url); await page.waitForSelector('#topbar');
    const tap = async sel => { await page.locator(sel + ':visible').first().click(); };
    const stool = async sh => { await page.evaluate(() => { try { closeSheet(); } catch (e) {} }); await tap('[data-act="stool"]:not([data-day])'); await tap(`[data-act="sh"][data-v="${sh}"]`); await tap('[data-act="stdone"]'); await page.waitForTimeout(150); };
    const open = () => page.locator('#sheet [data-act=stnotegot]:visible').count();
    await stool(2); ok(T + 'a formed stool brings no note', (await open()) === 0);
    await page.clock.setFixedTime(new Date(2026, 9, 29, 12, 0)); await stool(4); ok(T + 'the first watery stool brings the note', (await open()) === 1);
    const text = await page.locator('#sheet').innerText(), href = await page.locator('#sheet a[href*="library"]').getAttribute('href');
    ok(T + 'it says older food comes out', lang === 'en' ? /older food/.test(text) : /plus ancienne/.test(text), text);
    ok(T + 'it names beer', /bière|beer/i.test(text));
    ok(T + 'it links The Library card', href === 'https://v3ktor.org/library/app/#transit', href);
    ok(T + 'it uses no word the logs never use', !(lang === 'en' ? /\b(should|avoid|safe|trigger)\b/i : /(devrais|évite|sécuritaire|déclench|vous)/i).test(text), text);
    await tap('#sheet [data-act=stnotegot]');
    ok(T + '“Got it” is saved', await page.evaluate(k => JSON.parse(localStorage.getItem(k)).stnote === true, fx.key));
    await page.clock.setFixedTime(new Date(2026, 9, 29, 16, 0)); await stool(3); ok(T + 'after “Got it” it never comes again', (await open()) === 0);
    ok(T + 'no script error', errors.length === 0, errors.join('\n')); await ctx.close();
  } } finally { await browser.close(); await srv.close(); }
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `gut stool note: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
