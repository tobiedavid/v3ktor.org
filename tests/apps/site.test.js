// The site as a whole: one language choice for every page, a preview and an address for each landing page,
// a map for search engines, and a way to write to the project from every landing page.
//   node tests/apps/site.test.js      (needs Playwright with Chromium)
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..'), SITE = 'https://v3ktor.org/';
let pass = 0, fail = 0; const ok = (name, cond, detail) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 700) : '')); } }; const same = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) pass++; else { fail++; console.log('FAIL ' + name + '\n     got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want)); } };
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const LANDING = ['index.html', 'library/index.html', 'library/fr/index.html', 'gut/index.html', 'gut/fr/index.html', 'threshold/index.html', 'patch/index.html', 'sollum/index.html', 'v3ktor/index.html'];
(async () => {
  // --- on plain files
  for (const f of LANDING) { const h = read(f);
    const img = (/<meta property="og:image" content="([^"]+)"/.exec(h) || [])[1] || '';
    same(f + ': its preview picture has a full address, on this site, and the file is here', [img.startsWith(SITE), img.startsWith(SITE) && fs.existsSync(path.join(ROOT, img.slice(SITE.length)))], [true, true]);
    const can = (/<link rel="canonical" href="([^"]+)"/.exec(h) || [])[1] || '';
    same(f + ': it names its own address', can, SITE + f.replace(/index\.html$/, ''));
    same(f + ': it gives the project’s address to write to', /href="mailto:hello@v3ktor\.app"/.test(h) || /hello@v3ktor\.app/.test(h), true);
    same(f + ': no page keeps a language key of its own', /site\.lang/.test(h), false); }
  const map = read('sitemap.xml'), locs = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  same('the sitemap lists only pages that exist here', locs.filter(u => !u.startsWith(SITE) || !fs.existsSync(path.join(ROOT, u.slice(SITE.length), 'index.html'))), []);
  same('the sitemap lists every landing page', LANDING.map(f => SITE + f.replace(/index\.html$/, '')).filter(u => !locs.includes(u)), []);
  same('robots.txt lets pages be read and names the sitemap', [/^Allow: \/$/m.test(read('robots.txt')), read('robots.txt').includes('Sitemap: ' + SITE + 'sitemap.xml')], [true, true]);
  // --- in a browser: a language chosen on one page is the language of the others
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block', locale: 'en-CA', viewport: { width: 360, height: 780 } }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const langOf = async u => { await page.goto(srv.url + u); await page.waitForTimeout(150); return page.evaluate(() => document.documentElement.lang.slice(0, 2)); };
    const PAGES = ['/patch/', '/sollum/', '/v3ktor/', '/threshold/', '/'];
    for (const u of PAGES) same('before any choice, ' + u + ' follows the phone (English)', await langOf(u), 'en');
    // each of these pages has visited once in English; now French is chosen on the front page
    await page.goto(srv.url + '/'); await page.click('[data-set-lang="fr"]');
    for (const u of PAGES) same('French chosen on the front page: ' + u + ' is in French, even after an English visit', await langOf(u), 'fr');
    same('and the instrument’s page opens the French instrument', await page.evaluate(async () => { return 0; }).then(() => langOf('/v3ktor/')).then(() => page.getAttribute('a.openApp', 'href')), 'fr/app/');
    // chosen back on a tool's page: the front page and the others follow
    await page.goto(srv.url + '/sollum/'); await page.click('.lang button[data-l="en"]');
    for (const u of ['/', '/patch/', '/v3ktor/', '/threshold/']) same('English chosen on Sollum’s page: ' + u + ' follows', await langOf(u), 'en');
    // every tool's page says, in the language shown, what it gauges and what it cannot see; the Library says it is the manual
    for (const l of ['en', 'fr']) { await page.evaluate(l => { try { localStorage.setItem('v3ktor-lang', l); } catch (e) {} }, l);
      for (const u of ['/patch/', '/sollum/', '/v3ktor/', '/threshold/', l === 'fr' ? '/gut/fr/' : '/gut/', l === 'fr' ? '/library/fr/' : '/library/']) { await page.goto(srv.url + u); await page.waitForTimeout(150);
        const t = await page.evaluate(() => [...document.querySelectorAll('.gauge')].filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ')));
        const want = /library/.test(u) ? (l === 'fr' ? /manuel des cinq jauges.*Ce que c’est.*Ce qu’elle ne fait pas/i : /manual for the five gauges.*What it is.*What it doesn’t do/i) : (l === 'fr' ? /l’une des cinq jauges.*Ce qu’elle mesure.*Ce qu’elle ne voit pas/i : /one of five gauges.*What it gauges.*What it can’t see/i);
        ok(u + ' says what it gauges and what it cannot see (' + l + ')', t.length === 1 && want.test(t[0]) && !(l === 'fr' ? /What it/ : /Ce qu/).test(t[0]), JSON.stringify(t)); }
      await page.goto(srv.url + '/'); await page.waitForTimeout(150);
      const g = await page.evaluate(() => [...document.querySelectorAll('article.q .q-gauge')].map(e => e.innerText.replace(/\s+/g, ' ')));
      ok('the front page gives each of the six tools one line on what it gauges, the Library as the manual (' + l + ')', g.length === 6 && g.filter(x => (l === 'fr' ? /^Mesure :/ : /^Gauges:/).test(x)).length === 5 && (l === 'fr' ? /^Pas une jauge/ : /^Not a gauge/).test(g[0]), JSON.stringify(g)); }
    // no landing page is wider than a phone, in either language
    for (const w of [320, 360]) { await page.setViewportSize({ width: w, height: 740 });
      for (const l of ['en', 'fr']) { await page.evaluate(l => { try { localStorage.setItem('v3ktor-lang', l); } catch (e) {} }, l);
        for (const u of ['/', '/patch/', '/sollum/', '/v3ktor/', '/threshold/', l === 'fr' ? '/gut/fr/' : '/gut/', l === 'fr' ? '/library/fr/' : '/library/']) { await page.goto(srv.url + u); await page.waitForTimeout(150);
          same(u + ' fits ' + w + ' pixels (' + l + ')', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
          // and again in a wider typeface: phones and test machines don't share one system font, and a page that only just fits here spills there
          await page.addStyleTag({ content: '*{font-family:"DejaVu Sans",Verdana,sans-serif!important}' }); await page.waitForTimeout(100);
          same(u + ' fits ' + w + ' pixels in a wider typeface (' + l + ')', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true); } } }
    same('no script error', errors, []); await ctx.close();
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `site: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
