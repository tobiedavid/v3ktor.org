// Pictures of every screen of the V3KTOR instrument, for a look before merging: the home menu, TEST's choice, a word session
// from the notice to the results (mood screen, thumb check, words, pause, break, check-in), the Hierarchy (locked, the list,
// each test's slider and pairs on its own background, the paused and end screens, the order in the dashboard), the dashboard's
// tabs, a word's sheet, Settings and FAQ. English and French at phone size (360 x 780), and English at a desktop width.
// Made-up sessions only; nothing is sent anywhere.
//   node tools/v3ktor/screens.js <folder>      writes one JPEG per screen into <folder>
//   node tools/v3ktor/screens.js --log         prints them as base64 lines instead (SHOT name part/parts data), for CI logs
// Needs Playwright with Chromium.
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { serve } = require('../../tests/lib/serve.js');
const ROOT = path.join(__dirname, '..', '..'), LOG = process.argv.includes('--log'), OUT = LOG ? null : process.argv[2];
if (!LOG && !OUT) { console.error('usage: node tools/v3ktor/screens.js <folder> | --log'); process.exit(2); }
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WORDS = ('anchor bond craft dawn ember forge grain harbor iron journey keel lantern meadow north orchard pillar quarry ridge stone timber umber vessel willow yarrow zenith ' +
  'ashen brine cinder dusk ebb fallow gale hearth isle juniper kindle loam moor nettle oak pebble quill rook sage thistle upland vale wren yew zephyr').split(' ');
function sessions(n) {
  return Array.from({ length: n }, (_, s) => ({ ts: Date.UTC(2026, 11, 1 + s, 16), mode: 'standard', complete: 1, n: 30, pos: 15, neg: 15, rt: 650, cfl: 0, vad: [50, 50, 50],
    posWords: [], negWords: [], cflWords: [], fastWords: [], resp: WORDS.map((w, i) => [w, (i < 25) !== (i === s + 3) ? 1 : 0, 480 + i * 11 + s, 0]) }));
}
async function shoot(page, name) {
  await sleep(250);
  const buf = await page.screenshot({ type: 'jpeg', quality: 62 });
  if (OUT) { fs.writeFileSync(path.join(OUT, name + '.jpg'), buf); return; }
  const b = buf.toString('base64'), N = 8000, parts = Math.ceil(b.length / N);
  for (let i = 0; i < parts; i++) console.log(`SHOT ${name} ${i + 1}/${parts} ${b.slice(i * N, (i + 1) * N)}`);
}
async function run(browser, srv, lang, at, vw, vh, tag, full) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const LS = lang === 'fr' ? 'tc_fr_v3' : 'tc_en_v3';
  const step = async (name, fn) => { try { await fn(); await shoot(page, `${tag}-${name}`); } catch (e) { console.log(`NOTE ${tag}-${name}: ${String(e.message || e).split('\n')[0]}`); } };
  await page.goto(srv.url + at, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready); await sleep(600);
  const cdp = await ctx.newCDPSession(page);
  const touch = async (x, y, hold) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await sleep(hold); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  if (full) await step('00-first-launch', async () => {});
  const reset = n => page.evaluate(([LS, S]) => {
    document.documentElement.removeAttribute('data-first-launch'); CFG.showIntro = false; CFG.privacy = true;
    for (const id of ['invitation', 'briefing']) { const e = document.getElementById(id); if (e) { e.style.display = 'none'; e.classList.remove('show'); } }
    localStorage.setItem(LS, JSON.stringify(S)); try { hiChoiceClose(); } catch (e) {} try { closeDashboard(); } catch (e) {} showMenu();
  }, [LS, sessions(n)]);
  await reset(3);
  await step('01-home', async () => {});
  await step('02-test-choice', async () => { await page.evaluate(() => hiChoiceOpen()); });
  await step('03-hierarchy-list', async () => { await page.evaluate(() => hiChoiceRender('hier')); });
  if (full) {
    await reset(2);
    await step('04-test-choice-locked', async () => { await page.evaluate(() => hiChoiceOpen()); });
    await reset(3);
  }
  // Hierarchy: each test, slider then pairs; the yes test to its end
  for (const t of (full ? ['yes', 'syes', 'no', 'sno'] : ['yes'])) {
    await page.evaluate(() => { hiChoiceOpen(); hiChoiceRender('hier'); });
    if (t === 'yes') {   // the first test of this version: the goal screen, then the slider; its first pairs are practice
      await step('09-yes-goal', async () => { await page.evaluate(t => hiOpen(t), t); });
      await step(`10-${t}-slider`, async () => { await page.evaluate(() => hiGoalOk()); });
    } else await step(`10-${t}-slider`, async () => { await page.evaluate(t => hiOpen(t), t); });
    await step(`11-${t}-slider-set`, async () => {
      const r = await page.evaluate(() => { const b = document.getElementById('hi-track').getBoundingClientRect(); return { x: b.left + b.width * 0.35, y: b.top + b.height / 2 }; });
      await touch(r.x, r.y, 60);
    });
    await step(`12-${t}-pair`, async () => { await page.click('#hi-go'); await page.waitForFunction(() => _hiOpen && _hiOpen.shown != null, null, { timeout: 5000 }); });
    if (t === 'yes' || !full) {
      await step(`13-${t}-paused`, async () => { await page.evaluate(() => hiPause('b')); });
      await page.evaluate(() => hiResume());
      await step(`14-${t}-end`, async () => {
        for (let i = 0; i < 120; i++) {
          const st = await page.evaluate(() => document.getElementById('hi-end').style.display !== 'none' ? 'end' : (_hiOpen && _hiOpen.shown != null && !_hiOpen.busy && _hiOpen.cur ? 'pair' : 'wait'));
          if (st === 'end') break; if (st === 'wait') { await sleep(60); continue; }
          const b = await page.evaluate(() => { const r = document.getElementById('hi-a').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
          await touch(b.x, b.y, 60); await sleep(320);
        }
      });
    } else await page.evaluate(() => { hiPause('b'); hiStop(); });
    await page.evaluate(() => hiClose());
  }
  if (full) await step('05-goal-from-list', async () => { await page.evaluate(() => { hiChoiceOpen(); hiChoiceRender('hier'); hiGoal(null); }); });
  await page.evaluate(() => { if (hiGoalOpen()) hiGoalOk(); });
  await step('15-dashboard-hierarchy', async () => { await page.evaluate(() => { hiChoiceClose(); openDashboard(); switchDashboardTab('hier'); }); });
  await step('16-dashboard-hierarchy-bottom', async () => { await page.evaluate(() => { const p = document.getElementById('dashboard-panel'); p.scrollTop = p.scrollHeight; }); });
  await step('17-dashboard-baseline', async () => { await page.evaluate(() => { const p = document.getElementById('dashboard-panel'); p.scrollTop = 0; switchDashboardTab('baseline'); }); });
  if (full) {
    await step('18-dashboard-calibration', async () => { await page.evaluate(() => switchDashboardTab('calib')); });
    await step('19-dashboard-log', async () => { await page.evaluate(() => switchDashboardTab('log')); });
    await step('20-word-sheet', async () => { await page.evaluate(() => openWordSheet('anchor')); });
    await page.evaluate(() => { try { closeWordSheet(true); } catch (e) {} closeDashboard(); });
    await step('21-settings', async () => { await page.evaluate(() => openSettings()); });
    await step('22-settings-bottom', async () => { await page.evaluate(() => { const p = document.getElementById('settings-panel'); p.scrollTop = p.scrollHeight; }); });
    await page.evaluate(() => { closeSettings(); });
    await step('23-faq', async () => { await page.evaluate(() => openHelp()); });
    await page.evaluate(() => { closeHelp(); });
    // the check-in, as after a saved session
    await page.evaluate(() => { try { CFG.ci = true; } catch (e) {} });
    await step('24-check-in', async () => { await page.evaluate(() => { document.getElementById('menu').classList.add('hid'); ciAfterSession(loadSessions()[0], () => {}); }); });
    await step('25-check-in-events', async () => { await page.evaluate(() => ciToggleEvents()); });
    await page.evaluate(() => { try { ciSkip(); } catch (e) {} showMenu(); });
    // a word session, from the notice to the results
    await page.evaluate(() => { CFG.motor = true; CFG.wc = 12; CFG.bs = 6; CFG.bd = 1; try { CFG.ci = true; } catch (e) {} });
    await step('30-notice', async () => { await page.evaluate(() => { hiChoiceOpen(); hiChoiceWord(); }); });
    await step('31-mood', async () => { await page.evaluate(() => launchCalibration()); await sleep(400); });
    await step('32-mood-hint-closed', async () => { await page.evaluate(() => { try { dismissMoodHint(); } catch (e) {} }); });
    await page.evaluate(() => { try { skipMood(); } catch (e) {} });
    let motorShot = false, wordShot = false, pauseShot = false, breakShot = false;
    const guard = Date.now() + 90000;
    while (Date.now() < guard) {
      const st = await page.evaluate(() => ({ active: _testActive, awaiting: _awaiting, word: currentWord ? currentWord[0] : null, motor: _motor.active, bk: getComputedStyle(document.getElementById('bk')).display !== 'none', shown: engine ? engine.shownCount : 0 }));
      if (!st.active) break;
      if (st.bk && !breakShot) { breakShot = true; await shoot(page, `${tag}-35-break`); }
      if (!st.awaiting || !st.word) { await sleep(40); continue; }
      if (st.motor) { if (!motorShot) { motorShot = true; await shoot(page, `${tag}-33-thumb-check`); } await sleep(200); await touch(st.word === '►' ? vw * 0.75 : vw * 0.25, vh * 0.66, 80); await sleep(150); continue; }
      if (!wordShot) { wordShot = true; await shoot(page, `${tag}-34-word`); }
      if (st.shown === 3 && !pauseShot) { pauseShot = true; await page.evaluate(() => openPause()); await shoot(page, `${tag}-36-paused`); await page.evaluate(() => resumeTest()); await sleep(300); continue; }
      await sleep(250); await touch(st.shown % 2 ? vw * 0.75 : vw * 0.25, vh * 0.66, 90);
      await page.waitForFunction(w => !_awaiting || !currentWord || currentWord[0] !== w, st.word, { timeout: 5000 }).catch(() => {});
    }
    await sleep(800);
    await step('39-results', async () => { await sleep(6000); });
    await step('40-results-later', async () => { await sleep(6000); });
  }
  if (errors.length) console.log(`NOTE ${tag} script errors: ${errors.join(' | ').slice(0, 400)}`);
  await ctx.close();
}
(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    await run(browser, srv, 'en', '/v3ktor/app/', 360, 780, 'en', true);
    await run(browser, srv, 'fr', '/v3ktor/fr/app/', 360, 780, 'fr', true);
    await run(browser, srv, 'en', '/v3ktor/app/', 1280, 800, 'desk', false);
  } finally { await browser.close(); await srv.close(); }
  console.log('screens: done');
})();
