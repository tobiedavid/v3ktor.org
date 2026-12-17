// Threshold Log 0.8.2: the first time a watery or loose stool is reported, a note says a stool soon after eating is mostly older food,
// with a link to The Library's card. It comes once (until "Got it"), never for other effects, and its words keep the app's rules.
//   node tests/threshold/stool-note.test.js      (needs Playwright with Chromium)
'use strict';
const { ZONE } = require('../lib/zone.js');
const path = require('path'), { chromium } = require('playwright');
const { serve } = require('../lib/serve.js'), O = require('./oracle.js'), P = require('./people.js'), { build } = require('./state.js');
const ROOT = path.join(__dirname, '..', '..'), KEY = 'v3k.threshold.v1';
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail ? '\n     ' + String(detail).slice(0, 400) : '')); } }
const word = list => new RegExp('(?<![\\p{L}\\p{N}])(' + list.join('|') + ')(?![\\p{L}\\p{N}])', 'iu');
const BAN = { en: word(['causes?', 'caused', 'triggers?', 'triggered', 'safe', 'should', 'avoid', 'cut']), fr: word(['causes?', 'causée?s?', 'déclenche', 'devrais', 'devrait', 'dois', 'doit', 'évite', 'éviter', 'coupe', 'couper', 'vous', 'votre']) };

(async () => {
  const table = O.loadTable(), srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const lang of ['en', 'fr']) {
      const person = P.steady(), B = build(person, table, lang), T = `[${lang}] `;
      const ctx = await browser.newContext({ viewport: { width: 320, height: 700 }, locale: lang === 'fr' ? 'fr-CA' : 'en-CA', timezoneId: ZONE, reducedMotion: 'reduce', serviceWorkers: 'block' });
      const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
      await page.clock.setFixedTime(person.now);
      await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(B.state)]);
      await page.goto(srv.url + '/threshold/app/'); await page.waitForSelector('#topbar .in');
      const report = async code => { await page.evaluate(() => closeSheet()); await page.click('.mb.fx'); await page.click('#sheet [data-act=fxtab][data-v=phys]'); await page.click(`#sheet [data-act=fxk][data-v="${code}"]`); await page.click('#sheet [data-act=fxdone]'); await page.waitForTimeout(150); };
      const noteOpen = () => page.locator('#sheet.on [data-act=stoolgot]').count();
      await report('head'); ok(T + 'a headache brings no note', (await noteOpen()) === 0);
      await report('loose'); ok(T + 'the first loose stool brings the note', (await noteOpen()) === 1);
      const text = await page.locator('#sheet').innerText();
      ok(T + 'its words keep the app’s rules', !BAN[lang].test(text), (text.match(BAN[lang]) || [])[0]);
      ok(T + 'it says older food comes out', lang === 'en' ? /older food/.test(text) : /plus ancienne/.test(text), text);
      const href = await page.locator('#sheet a').getAttribute('href');
      ok(T + 'it links The Library’s card on transit', href === 'https://v3ktor.org/library/app/#transit', href);
      const box = await page.evaluate(() => { const s = document.getElementById('sheet'); return s.scrollWidth <= s.clientWidth + 1; }); ok(T + 'nothing runs off a 320-pixel screen', box);
      await report('diar'); ok(T + 'closed without “Got it”, it comes again', (await noteOpen()) === 1);
      await page.click('#sheet [data-act=stoolgot]');
      const seen = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).seenStool, KEY); ok(T + '“Got it” is saved', seen === true);
      await report('diar'); ok(T + 'after “Got it” it never comes again', (await noteOpen()) === 0);
      await page.reload(); await page.waitForSelector('#topbar .in'); await report('loose'); ok(T + 'not after a reload either', (await noteOpen()) === 0);
      ok(T + 'no script error', errors.length === 0, errors.join('\n'));
      await ctx.close();
    }
  } finally { await browser.close(); await srv.close(); }
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `threshold stool note: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
