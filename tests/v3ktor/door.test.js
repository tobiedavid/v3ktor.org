// The way across from v3ktor.app. A browser keeps each address's storage apart, so sessions saved at v3ktor.app can't be read
// here. tobiedavid/V3KTOR serves export.html there: it saves those sessions as a backup file, and for someone who also has
// sessions on v3ktor.org it joins the two into one file, since the instrument's IMPORT replaces what it holds.
//
// In a real browser, with made-up sessions, each site answered from its own checkout at its own address (no network):
//  - the door shows what is saved there, in English and French, on a 320-pixel phone; with nothing saved it says so;
//  - the file it saves holds exactly that address's tc_ keys, and the page writes and erases nothing;
//  - the instrument here imports that file as it is;
//  - joined with an export made by the instrument here: every session of both, once, newest first, this site's copy of a
//    session found in both, this site's settings, the word notes of both;
//  - a file that isn't a V3KTOR export is refused, and nothing in a file is ever put on the page as markup;
//  - v3ktor.app's four redirects stop at the door when sessions are saved there and go straight to v3ktor.org when not, and
//    "don't stop here again" is kept.
//
//   node tests/v3ktor/door.test.js <path to a checkout of tobiedavid/V3KTOR>     (needs Playwright with Chromium)
// Not in tests/run.js: it needs that second checkout, like tools/v3ktor/sync.js. Run it when export.html or the redirects change.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', '..'), OLD = process.argv[2] && path.resolve(process.argv[2]);
if (!OLD || !fs.existsSync(path.join(OLD, 'export.html'))) { console.error('usage: node tests/v3ktor/door.test.js <path to a checkout of tobiedavid/V3KTOR that has export.html>'); process.exit(2); }
let pass = 0, fail = 0;
const same = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) pass++; else { fail++; console.log('FAIL ' + name + '\n     got  ' + JSON.stringify(got).slice(0, 600) + '\n     want ' + JSON.stringify(want).slice(0, 600)); } };
const ok = (name, cond, detail) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail ? '\n     ' + String(detail).slice(0, 400) : '')); } };

// ---- each site answered from its checkout, at its real address; anything else is refused and counted ----
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.woff2': 'font/woff2' };
async function wire(ctx, outside) {
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return route.continue();
    const root = u.hostname === 'v3ktor.app' ? OLD : u.hostname === 'v3ktor.org' ? ROOT : null;
    if (!root) { outside.push(u.href); return route.abort(); }
    let file = path.join(root, decodeURIComponent(u.pathname));
    if (!file.startsWith(root)) return route.fulfill({ status: 403, body: '' });
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, contentType: TYPES['.html'], body: fs.readFileSync(path.join(root, '404.html')) });   // as GitHub Pages does
    route.fulfill({ status: 200, contentType: TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', body: fs.readFileSync(file) });
  });
}
const APP = 'https://v3ktor.app', ORG = 'https://v3ktor.org';
const all = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
const seed = async (page, at, keys) => { await page.goto(at); await page.evaluate(k => { for (const n in k) localStorage.setItem(n, k[n]); }, keys); };
const saved = async (page, click) => { const [d] = await Promise.all([page.waitForEvent('download'), click()]); const file = await d.path(); return { name: d.suggestedFilename(), file, json: JSON.parse(fs.readFileSync(file, 'utf8')) }; };
const settle = async (page, want) => { try { await page.waitForURL(want, { timeout: 8000 }); } catch (e) {} return page.url(); };
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const byName = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));

// ---- made-up sessions (the shape tests/v3ktor/yes.test.js uses), stored newest first as the instrument stores them ----
const DAY = 86400000, T0 = Date.UTC(2026, 7, 3, 12, 0, 0);
const mk = (i, from) => ({ ts: T0 + i * DAY, mood: 'calm', n: 60, pos: 30, neg: 30, rt: 600 + i, cfl: 1, vad: [10, 20, 30], mode: 'standard', complete: 1, posWords: [], negWords: [], cflWords: [], fastWords: [], from });
const there = {   // saved at v3ktor.app
  tc_en_v3: JSON.stringify([4, 3, 2, 1, 0].map(i => mk(i, 'app'))),
  tc_fr_v3: JSON.stringify([6, 5].map(i => mk(i, 'app'))),
  tc_en_v3_bak: JSON.stringify([mk(-9, 'app')]),
  tc_wordnotes_v1: JSON.stringify({ calm: { note: 'a note from before', misread: [T0] }, storm: { note: 'only at v3ktor.app' } }),
  tc_settings_v3: JSON.stringify({ privacy: true, where: 'app' }),
  tc_first_completed_v1: '1',
};
const notOurs = { 'something.else': 'x' };
const hereNew = {   // done on v3ktor.org since the move; the session of day 4 is in both
  tc_en_v3: JSON.stringify([11, 10, 4].map(i => mk(i, 'org'))),
  tc_wordnotes_v1: JSON.stringify({ calm: { note: '', misread: [T0 + 10 * DAY] }, river: { note: 'only at v3ktor.org' } }),
  tc_settings_v3: JSON.stringify({ privacy: true, where: 'org' }),
};
const OTHERS = { 'thepatch.v1': '{"a":{"sleep":"6"}}', 'v3k.gut.v1': '{"route":"fast"}', 'sollumapp.v1': '{"sessions":[]}' };
const phone = { viewport: { width: 320, height: 640 }, timezoneId: 'UTC', locale: 'en-CA', serviceWorkers: 'block' };
const confirmImport = async page => { await page.waitForTimeout(500); await page.locator('button:visible').filter({ hasText: /^\s*(ok|importer|confirmer)\s*$/i }).last().click(); await page.waitForTimeout(2500); };

(async () => {
  const browser = await chromium.launch(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'v3k-door-'));
  try {
    // ---- the page itself ----
    const src = fs.readFileSync(path.join(OLD, 'export.html'), 'utf8');
    ok('the page never builds markup from text', !/innerHTML|insertAdjacentHTML|document\.write/.test(src));
    ok('it asks nothing of the network', !/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|<img|<link[^>]+stylesheet|<script[^>]+src=/.test(src));
    same('the one key it writes is its own, and it removes none', [[...src.matchAll(/localStorage\.setItem\(([^,]+),/g)].map(m => m[1]), /localStorage\.(removeItem|clear)\(/.test(src)], [['DONE_KEY'], false]);
    for (const f of ['v3ktor_eng.html', 'v3ktor_fr.html']) {   // tests/v3ktor/copy.test.js asks this of the copy built from these files
      const keys = [...fs.readFileSync(path.join(OLD, f), 'utf8').matchAll(/localStorage\.(?:get|set|remove)Item\('([^']+)'/g)].map(m => m[1]);
      ok(f + ': every storage key it names still starts with tc_', keys.length >= 2 && keys.every(k => k.startsWith('tc_')), keys.join(' '));
    }

    // ---- sessions saved at v3ktor.app: what the door shows, and the file it saves ----
    const outside = [], errors = [];
    const ctx = await browser.newContext(phone); await wire(ctx, outside);
    const door = await ctx.newPage(); door.on('pageerror', e => errors.push(e.message));
    await seed(door, APP + '/README.md', Object.assign({}, there, notOurs));
    await door.goto(APP + '/export.html');
    same('with sessions saved, the door shows them and not the empty message', [await door.isVisible('#some'), await door.isVisible('#none')], [true, false]);
    same('English sessions, with their first and last day', await door.textContent('#foundEn'), '5 English sessions, from 2026-08-03 to 2026-08-07.');
    same('French sessions, with their first and last day', await door.textContent('#foundFr'), '2 French sessions, from 2026-08-08 to 2026-08-09.');
    same('a cleared log is named too', await door.textContent('#foundBak'), 'Cleared log: 1 session, which RESTORE CLEARED LOG can still bring back. The file carries it too.');
    ok('it fits a 320-pixel phone', await fits(door));
    same('opened by its own address, it does not offer “don’t stop here again”', await door.isVisible('#doneBtn'), false);
    const before = await all(door);
    const first = await saved(door, () => door.click('#saveOld'));
    ok('the file has its own name', /^v3ktor-app-sessions-\d{4}-\d\d-\d\d\.json$/.test(first.name), first.name);
    same('it is a V3KTOR backup', [first.json.app, first.json.schema, typeof first.json.keys], ['V3KTOR', 2, 'object']);
    same('it holds exactly the tc_ keys saved at v3ktor.app, as they were', byName(first.json.keys), byName(there));
    same('saving wrote nothing and erased nothing', await all(door), before);
    ok('it says the file was saved', /^Saved as v3ktor-app-sessions-/.test(await door.textContent('#msgOld')));

    // ---- the instrument here takes that file as it is ----
    const inst = await ctx.newPage(); inst.on('pageerror', e => errors.push(e.message));
    await seed(inst, ORG + '/404.html', OTHERS);
    await inst.goto(ORG + '/v3ktor/app/'); await inst.waitForTimeout(800);
    await inst.setInputFiles('#import-file', first.file); await confirmImport(inst);
    let got = await all(inst);
    same('imported: the sessions, the cleared log and the word notes from v3ktor.app', [got.tc_en_v3, got.tc_fr_v3, got.tc_en_v3_bak, got.tc_wordnotes_v1], [there.tc_en_v3, there.tc_fr_v3, there.tc_en_v3_bak, there.tc_wordnotes_v1]);
    same('the instrument reads five sessions', await inst.evaluate(() => loadSessions().length), 5);
    same('the other tools’ entries are as they were', Object.fromEntries(Object.keys(OTHERS).map(k => [k, got[k]])), OTHERS);

    // ---- someone who has done sessions on v3ktor.org since: one file with both ----
    await inst.evaluate(k => { Object.keys(localStorage).filter(n => n.startsWith('tc_')).forEach(n => localStorage.removeItem(n)); for (const n in k) localStorage.setItem(n, k[n]); }, hereNew);
    await inst.reload(); await inst.waitForTimeout(800);
    const org = await saved(inst, () => inst.evaluate(() => exportData()));
    same('the instrument’s own export holds this site’s three sessions', JSON.parse(org.json.keys.tc_en_v3).map(s => s.ts), [11, 10, 4].map(i => T0 + i * DAY));
    await door.bringToFront(); await door.setInputFiles('#orgFile', org.file);
    await door.waitForSelector('#saveMix:visible');
    same('the door says what the combined file holds', await door.textContent('#msgMix'), 'Combined: 7 English and 2 French sessions. 6 from here, 3 from v3ktor.org, 1 found in both and kept once.');
    ok('it still fits a 320-pixel phone', await fits(door));
    const mix = await saved(door, () => door.click('#saveMix'));
    ok('the combined file has its own name', /^v3ktor-combined-\d{4}-\d\d-\d\d\.json$/.test(mix.name), mix.name);
    const en = JSON.parse(mix.json.keys.tc_en_v3);
    same('every English session of both, once, newest first', en.map(s => s.ts), [11, 10, 4, 3, 2, 1, 0].map(i => T0 + i * DAY));
    same('a session found in both is this site’s copy; the rest keep where they came from', en.map(s => s.from), ['org', 'org', 'org', 'app', 'app', 'app', 'app']);
    same('each session is whole', [en[2], en[6]], [mk(4, 'org'), mk(0, 'app')]);
    same('the French sessions, which only v3ktor.app had', JSON.parse(mix.json.keys.tc_fr_v3), JSON.parse(there.tc_fr_v3));
    same('the cleared log, which only v3ktor.app had', mix.json.keys.tc_en_v3_bak, there.tc_en_v3_bak);
    same('this site’s settings stand, not v3ktor.app’s', [mix.json.keys.tc_settings_v3, JSON.parse(mix.json.keys.tc_settings_v3).where], [org.json.keys.tc_settings_v3, 'org']);
    same('word notes of both: a note kept where this site’s is empty, misread flags joined', JSON.parse(mix.json.keys.tc_wordnotes_v1),
      { calm: { note: 'a note from before', misread: [T0 + 10 * DAY, T0] }, storm: { note: 'only at v3ktor.app' }, river: { note: 'only at v3ktor.org' } });
    ok('only tc_ keys, all text', Object.keys(mix.json.keys).every(k => k.startsWith('tc_') && typeof mix.json.keys[k] === 'string'), Object.keys(mix.json.keys).join(' '));
    same('joining wrote nothing and erased nothing at v3ktor.app', await all(door), before);
    await inst.bringToFront(); await inst.setInputFiles('#import-file', mix.file); await confirmImport(inst);
    got = await all(inst);
    same('the instrument here imports the combined file: seven English sessions, two French', [await inst.evaluate(() => loadSessions().length), JSON.parse(got.tc_fr_v3).length], [7, 2]);
    same('its sessions are the combined ones', got.tc_en_v3, mix.json.keys.tc_en_v3);
    same('the other tools’ entries are still as they were', Object.fromEntries(Object.keys(OTHERS).map(k => [k, got[k]])), OTHERS);

    // ---- files that aren't what it asks for ----
    await door.bringToFront();
    const bad = (name, text) => { const f = path.join(tmp, name); fs.writeFileSync(f, text); return f; };
    await door.setInputFiles('#orgFile', bad('notjson.json', 'not a file of ours <b>')); await door.waitForTimeout(300);
    same('a file that isn’t JSON is refused, and the combined file is taken away', [await door.textContent('#msgMix'), await door.getAttribute('#msgMix', 'class'), await door.isVisible('#saveMix')], ['That file isn’t readable. Choose the file that EXPORT saved on v3ktor.org.', 'msg bad', false]);
    await door.setInputFiles('#orgFile', bad('other.json', JSON.stringify({ app: 'the-patch', state: {} }))); await door.waitForTimeout(300);
    same('another tool’s backup is refused', [await door.textContent('#msgMix'), await door.isVisible('#saveMix')], ['That isn’t a V3KTOR export. Choose the file that EXPORT saved on v3ktor.org.', false]);
    const markup = '<img src=x onerror="window.__ran=1">';
    await door.setInputFiles('#orgFile', bad('markup.json', JSON.stringify({ app: 'V3KTOR', source: markup, lang: markup, keys: { tc_en_v3: 'not json', tc_number: 5, other: 'zzz', [markup]: markup, tc_settings_v3: markup } })));
    await door.waitForSelector('#saveMix:visible');
    same('a file carrying markup adds nothing to the page and runs nothing', [await door.evaluate(() => document.querySelectorAll('main img, main script').length), await door.evaluate(() => window.__ran)], [0, undefined]);
    const odd = await saved(door, () => door.click('#saveMix'));
    same('from an odd file: only its tc_ text keys are taken, and sessions it can’t read leave the ones from here whole', [Object.keys(odd.json.keys).sort(), JSON.parse(odd.json.keys.tc_en_v3).length, odd.json.keys.tc_settings_v3], [Object.keys(there).sort(), 5, markup]);

    // ---- French ----
    await door.goto(APP + '/export.html?lang=fr');
    same('in French when asked', [await door.getAttribute('html', 'lang'), await door.textContent('#foundEn'), await door.textContent('#foundFr')], ['fr-CA', '5 sessions en anglais, du 2026-08-03 au 2026-08-07.', '2 sessions en français, du 2026-08-08 au 2026-08-09.']);
    same('the French page sends to the French instrument', await door.getAttribute('#some .fr a', 'href'), 'https://v3ktor.org/v3ktor/fr/app/');
    ok('the French page fits a 320-pixel phone', await fits(door));
    await door.click('.lang button[data-l="en"]');
    same('the language buttons switch it', [await door.getAttribute('html', 'lang'), await door.textContent('#foundEn')], ['en-CA', '5 English sessions, from 2026-08-03 to 2026-08-07.']);

    // ---- v3ktor.app's redirects, with sessions saved there ----
    for (const [at, want] of [['/', '/export.html?auto'], ['/an-old-address', '/export.html?auto'], ['/v3ktor_eng.html', '/export.html?auto'], ['/v3ktor_fr.html', '/export.html?auto&lang=fr']]) {
      await door.goto(APP + at).catch(() => {});
      same(`v3ktor.app${at}, sessions saved: stops at the door`, await settle(door, u => u.pathname === '/export.html'), APP + want);
    }
    same('sent there by the redirect, the French app’s visitor gets French', await door.getAttribute('html', 'lang'), 'fr-CA');
    await door.goto(APP + '/export.html?auto');
    same('“don’t stop here again” waits until a file is saved', await door.isVisible('#doneBtn'), false);
    await saved(door, () => door.click('#saveOld'));
    same('then it is offered', await door.isVisible('#doneBtn'), true);
    await door.click('#doneBtn');
    same('it goes on to v3ktor.org', await settle(door, u => u.hostname === 'v3ktor.org'), ORG + '/');
    for (const [at, want] of [['/', ORG + '/'], ['/v3ktor_eng.html', ORG + '/'], ['/v3ktor_fr.html', ORG + '/?lang=fr']]) {
      await door.goto(APP + at).catch(() => {});
      same(`v3ktor.app${at}, after “don’t stop here again”: straight to v3ktor.org`, await settle(door, u => u.hostname === 'v3ktor.org'), want);
    }
    await door.goto(APP + '/export.html');
    same('opened by its own address the door still shows, and the sessions are still there', [await door.isVisible('#some'), (await all(door)).tc_en_v3], [true, there.tc_en_v3]);
    same('no script error', errors, []);
    same('nothing asked of another site', outside, []);
    await ctx.close();

    // ---- nothing saved at v3ktor.app ----
    const outside2 = [], ctx2 = await browser.newContext(phone); await wire(ctx2, outside2);
    const p2 = await ctx2.newPage(), errors2 = []; p2.on('pageerror', e => errors2.push(e.message));
    for (const [at, want] of [['/', ORG + '/'], ['/an-old-address', ORG + '/'], ['/v3ktor_eng.html', ORG + '/'], ['/v3ktor_fr.html', ORG + '/?lang=fr']]) {
      await p2.goto(APP + at).catch(() => {});
      same(`v3ktor.app${at}, nothing saved: straight to v3ktor.org`, await settle(p2, u => u.hostname === 'v3ktor.org'), want);
    }
    await seed(p2, APP + '/README.md', { tc_en_v3: '[]', tc_settings_v3: '{}' });
    await p2.goto(APP + '/v3ktor_eng.html').catch(() => {});
    same('an empty list of sessions is nothing saved', await settle(p2, u => u.hostname === 'v3ktor.org'), ORG + '/');
    await p2.goto(APP + '/export.html');
    same('the door says there is nothing, and offers no file', [await p2.isVisible('#none'), await p2.isVisible('#some'), await p2.isVisible('#saveOld')], [true, false, false]);
    same('it still leads to v3ktor.org', await p2.getAttribute('#goOrg', 'href'), ORG + '/');
    ok('the empty page fits a 320-pixel phone', await fits(p2));
    same('no script error, nothing saved', errors2, []);
    same('nothing asked of another site, nothing saved', outside2, []);
    await ctx2.close();

    // ---- the page that sends people there ----
    const landing = fs.readFileSync(path.join(ROOT, 'v3ktor', 'index.html'), 'utf8');
    same('the instrument’s page here links to the door, in both languages', (landing.match(/href="https:\/\/v3ktor\.app\/export\.html(\?lang=fr)?"/g) || []).length, 2);
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`v3ktor door: ${fail ? fail + ' FAILED, ' : 'all '}${pass}${fail ? ' passed' : ' checks passed'}`);
  process.exit(fail ? 1 : 0);
})();
