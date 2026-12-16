// Patterns: the pictures on its website page (patterns/index.html), taken from the app itself with its example days, in both languages.
// A phone-sized screen (390 × 780, at 2×), PNG into the folder given; tools/patterns/pictures_webp.py turns them into patterns/img/*.webp.
//   NODE_PATH=... PLAYWRIGHT_BROWSERS_PATH=... node tools/patterns/pictures.js <folder>
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../../tests/lib/serve.js');
const OUT = process.argv[2]; if (!OUT) { console.log('usage: node tools/patterns/pictures.js <folder>'); process.exit(1); }
const ROOT = path.join(__dirname, '..', '..');
// the example days end on the day the picture is taken; fixing the day keeps the pictures the same from one run to the next
const NOW = new Date('2026-12-16T15:00:00-07:00').getTime();

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const lang of ['en', 'fr']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, locale: lang === 'fr' ? 'fr-CA' : 'en-CA', timezoneId: 'America/Edmonton', serviceWorkers: 'block', colorScheme: 'light' });
      const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
      await page.clock.setFixedTime(NOW);
      await page.addInitScript(l => { localStorage.setItem('v3k.patterns.v1', JSON.stringify({ example: true, lang: l })); }, lang);
      await page.goto(srv.url + '/patterns/app/'); await page.waitForSelector('.cov');
      // the card's heading just under the app's bar
      const at = async sel => { await page.evaluate(sel => { const el = document.querySelector(sel); const bar = document.querySelector('.top'); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - (bar ? bar.offsetHeight : 0) - 8); }, sel); await page.waitForTimeout(120); };
      const shot = async n => { await page.screenshot({ path: path.join(OUT, `${n}-${lang}.png`) }); console.log(`${n}-${lang}`); };
      const mode = async m => { await page.evaluate(m => { S.mode = m; S.zoom = 28; UI.end = null; render(); }, m); await page.waitForTimeout(120); };
      await mode('side'); await at('[data-act="mode"]'); await shot('side');
      // a chart with its chips: the chart's bottom (and the dates under it) at the bottom of the screen
      const chart = async () => { await page.evaluate(() => { const svg = [...document.querySelectorAll('svg[aria-label]')].find(s => /one chart|un seul graphique/.test(s.getAttribute('aria-label'))); window.scrollTo(0, svg.getBoundingClientRect().bottom + scrollY - innerHeight + 64); }); await page.waitForTimeout(120); };
      await mode('overlap'); await chart(); await shot('overlap');
      await page.evaluate(() => { const e = eventsAll().find(x => x.kind === 'test'); S.mode = 'compare'; S.cmp = Object.assign({}, S.cmp, { by: 'date', ev: e.id, span: 7 }); render(); }); await page.waitForTimeout(120);
      await chart();
      await shot('compare');
      await page.evaluate(() => { const h = [...document.querySelectorAll('.card h2')].find(x => /bench|établi/i.test(x.textContent)); const bar = document.querySelector('.top'); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - (bar ? bar.offsetHeight : 0) - 8); }); await page.waitForTimeout(120);
      await shot('bench');
      if (errors.length) { console.log('script errors: ' + errors.join(' | ')); process.exitCode = 1; }
      await ctx.close();
    }
  } finally { await browser.close(); await srv.close(); }
})();
