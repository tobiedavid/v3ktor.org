// Patterns 0.2.6: the backup of what only Patterns holds (dated events, their notes, its settings).
// Checks: the backup text holds the events and settings and no tool's data; a download is offered; restoring the file
// after an erase brings the events back; a file that isn't a Patterns backup changes nothing; a backup whose events
// can't be read changes nothing; bad events in a good file are left out and counted; no tool's key is ever written.
//   node tests/patterns/backup.test.js      (needs Playwright with Chromium)
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..'), KEY = 'v3k.patterns.v1';
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } }

const EVENTS = [
  { id: 'e1', kind: 'ill', from: '2026-12-01', to: '2026-12-03', note: 'flu' },
  { id: 'e2', kind: 'x', from: '2026-12-05', note: 'started magnesium' },
];

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ acceptDownloads: true }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(srv.url + '/patterns/app/'); await page.waitForSelector('h1');
    const kinds = await page.evaluate(() => EVK);
    const evs = EVENTS.map((e, i) => Object.assign({}, e, { kind: i === 0 ? (kinds.includes('ill') ? 'ill' : kinds[0]) : kinds[kinds.length - 1] }));
    const toolKeys = await page.evaluate(() => SOURCES.flatMap(s => s.keys).concat(['v3k.days.v1']));
    await page.evaluate(([k, evs]) => { localStorage.setItem(k, JSON.stringify({ lang: 'en', events: evs, zoom: 7, mode: 'compare' })); }, [KEY, evs]);
    await page.reload(); await page.waitForSelector('h1');

    // open the menu and save a backup
    await page.evaluate(() => act('menu'));
    const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
    await page.click('[data-act="backup"]');
    const d = await dl;
    ok('a backup file is offered for download', !!d);
    ok('the file is named for Patterns and the day', d && /^patterns-backup-\d{4}-\d{2}-\d{2}\.json$/.test(d.suggestedFilename()), d && d.suggestedFilename());
    const text = await page.inputValue('#bktext');
    let b = null; try { b = JSON.parse(text); } catch (e) {}
    ok('the backup is JSON, marked as a Patterns backup', b && b.patterns_backup === 1 && typeof b.app_version === 'string');
    ok('it holds both events with their notes', b && b.events.length === 2 && b.events[1].note === 'started magnesium');
    ok('it holds the settings', b && b.zoom === 7 && b.mode === 'compare');
    ok('it holds no tool data', b && !('example' in b) && !toolKeys.some(k => text.includes(k)));
    const file = path.join(ROOT, 'tests', 'patterns', '.backup-test.json');
    require('fs').writeFileSync(file, text);

    // erase, then restore
    await page.click('[data-act="erase"]'); await page.click('[data-act="erase"]');
    ok('erase empties the events', (await page.evaluate(() => S.events.length)) === 0);
    await page.evaluate(() => act('menu'));
    await page.setInputFiles('#pRestore', file); await page.waitForFunction(() => /Restored/.test(document.getElementById('bkmsg').textContent));
    ok('restore brings both events back', (await page.evaluate(() => S.events.length)) === 2);
    ok('restore brings the settings back', (await page.evaluate(() => S.zoom === 7 && S.mode === 'compare')));
    ok('restore keeps the language in use', (await page.evaluate(() => S.lang)) === 'en');
    const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
    ok('the restored events are saved on the phone', stored && stored.events.length === 2);

    // a file that isn't a backup
    const bad = path.join(ROOT, 'tests', 'patterns', '.backup-bad.json');
    require('fs').writeFileSync(bad, JSON.stringify({ sessions: [] }));
    await page.setInputFiles('#pRestore', bad); await page.waitForFunction(() => /isn’t a Patterns backup/.test(document.getElementById('bkmsg').textContent));
    ok('a file that isn’t a backup changes nothing', (await page.evaluate(() => S.events.length)) === 2);

    // a backup whose events can't be read
    require('fs').writeFileSync(bad, JSON.stringify({ patterns_backup: 1, events: [{ id: 1 }, { kind: 'x' }], zoom: 90 }));
    await page.setInputFiles('#pRestore', bad); await page.waitForFunction(() => /None of the events/.test(document.getElementById('bkmsg').textContent));
    ok('a backup with no readable event changes nothing', (await page.evaluate(() => S.events.length === 2 && S.zoom === 7)));

    // one good event and one bad
    require('fs').writeFileSync(bad, JSON.stringify({ patterns_backup: 1, events: [evs[0], { id: 'z', kind: 'nope', from: 'x' }] }));
    await page.setInputFiles('#pRestore', bad); await page.waitForFunction(() => /couldn’t be read/.test(document.getElementById('bkmsg').textContent));
    ok('a bad event is left out and counted', (await page.evaluate(() => S.events.length)) === 1);

    // French
    await page.evaluate(() => { act('lang', 'fr'); act('menu'); });
    ok('the backup section is in French', await page.evaluate(() => /Faire une sauvegarde/.test(document.getElementById('sheet') ? document.getElementById('sheet').textContent : document.body.textContent)));

    const written = await page.evaluate(keys => keys.filter(k => localStorage.getItem(k) !== null), toolKeys);
    ok('no tool’s key is ever written', written.length === 0, written);
    ok('no script error', errors.length === 0, errors.join('\n'));
    for (const f of [file, bad]) try { require('fs').unlinkSync(f); } catch (e) {}
  } finally { await browser.close(); await srv.close(); }
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `patterns backup: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
