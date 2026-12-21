// The V3KTOR instrument's Hierarchy tab (1.7.0), in a real browser, English and French, with made-up sessions and real
// touches: closed with 2 sessions, open with 3; the yes test on a white background, the no test on black; the slider must be
// touched before the test starts; a steady chooser (one fixed preference) goes through a whole test, picking by touch, with
// one press outside the words; every pick is saved raw with its decision time, hold, places and gap, the top word random;
// the chooser's own order comes back from the picks alone; a left swipe during a test does nothing; Escape and the phone's
// Back button stop a test and keep its picks (the dashboard behind stays open), and a stopped test is not counted as done;
// a turned screen is logged and gets a new square; the four tabs' text fits a 360-pixel-wide phone; the session store is
// never touched.
//   node tests/v3ktor/hierarchy.test.js      (needs Playwright with Chromium)
//   V3K_ROOT=<a V3KTOR checkout> node tests/v3ktor/hierarchy.test.js      the same checks on the instrument's own repository
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const OWN = process.env.V3K_ROOT, ROOT = OWN || path.join(__dirname, '..', '..');
const PAGES = OWN ? [['en', '/v3ktor_eng.html', 'tc_en_v3', 'tc_hier_en_v1'], ['fr', '/v3ktor_fr.html', 'tc_fr_v3', 'tc_hier_fr_v1']]
  : [['en', '/v3ktor/app/', 'tc_en_v3', 'tc_hier_en_v1'], ['fr', '/v3ktor/fr/app/', 'tc_fr_v3', 'tc_hier_fr_v1']];
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } };
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 400) + '\n     want ' + JSON.stringify(want).slice(0, 400));
const sleep = ms => new Promise(r => setTimeout(r, ms));
// made-up sessions: 30 words; the first 15 mostly yes, the rest mostly no, each with its own usual speed
const WORDS = 'anchor bond craft dawn ember forge grain harbor iron journey keel lantern meadow north orchard pillar quarry ridge stone timber umber vessel willow yarrow zenith ashen brine cinder dusk ebb'.split(' ');
function sessions(n) {
  return Array.from({ length: n }, (_, s) => ({ ts: Date.UTC(2026, 11, 1 + s, 16), mode: 'standard', complete: 1, n: 30, pos: 15, neg: 15, rt: 650, cfl: 0, vad: [50, 50, 50],
    posWords: [], negWords: [], cflWords: [], fastWords: [], resp: WORDS.map((w, i) => [w, (i < 15) !== (i === s + 3) ? 1 : 0, 480 + i * 11 + s, 0]) }));
}
const PREF = w => -WORDS.indexOf(w);   // the steady chooser: always the word earlier in WORDS

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const [lang, at, LS, HK] of PAGES) {
      const T = `[${lang}] `, ctx = await browser.newContext({ viewport: { width: 400, height: 760 }, hasTouch: true, serviceWorkers: 'block' });
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(srv.url + at, { waitUntil: 'load' }); await page.waitForTimeout(400);
      const cdp = await ctx.newCDPSession(page);
      const touch = async (x, y, hold) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await sleep(hold);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      const prep = async n => page.evaluate(([LS, S]) => {
        CFG.showIntro = false; CFG.privacy = true;
        for (const id of ['invitation', 'briefing', 'disclaimer']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
        localStorage.setItem(LS, JSON.stringify(S)); openDashboard(); switchDashboardTab('hier');
        return { buttons: document.querySelectorAll('#hier-content .hi-test').length, enabled: document.querySelectorAll('#hier-content .hi-test:not(:disabled)').length,
          tab: document.getElementById('dash-tab-hier').classList.contains('active'), cites: document.querySelectorAll('#hier-content .hi-cite').length };
      }, [LS, sessions(n)]);
      const two = await prep(2);
      same(T + 'closed with 2 sessions: no test to start', [two.tab, two.buttons], [true, 0]);
      const three = await prep(3);
      same(T + 'open with 3 sessions: three tests, the credits under them', [three.buttons, three.enabled, three.cites], [3, 3, 7]);
      const before = await page.evaluate(LS => localStorage.getItem(LS), LS);

      // the yes test, run to the end
      await page.click('#hier-content .hi-test-yes');
      const scr = await page.evaluate(() => ({ shown: getComputedStyle(document.getElementById('hi-screen')).display, bg: getComputedStyle(document.getElementById('hi-screen')).backgroundColor, go: document.getElementById('hi-go').disabled }));
      same(T + 'yes test: white screen, START waits for the slider', [scr.shown, scr.bg, scr.go], ['flex', 'rgb(242, 242, 234)', true]);
      const tr = await page.evaluate(() => { const r = document.getElementById('hi-track').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
      await touch(tr.x + tr.w * 0.3, tr.y + tr.h / 2, 60); await sleep(100);
      ok(T + 'the slider set where it was touched; START ready', await page.evaluate(() => !document.getElementById('hi-go').disabled && Math.abs(_hiOpen.rec.slider.v - 300) <= 30));
      await page.click('#hi-go');
      let guard = Date.now() + 90000, n = 0, strayDone = false;
      const did = [];
      while (Date.now() < guard) {
        const st = await page.evaluate(() => {
          if (document.getElementById('hi-end').style.display !== 'none') return { end: true };
          if (!_hiOpen || _hiOpen.shown == null || _hiOpen.busy || !_hiOpen.cur) return { wait: true };
          const b = id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return { w: e.dataset.w, x: r.left + r.width / 2, y: r.top + r.height / 2, vis: getComputedStyle(e).visibility }; };
          const z = document.getElementById('hi-zone').getBoundingClientRect();
          return { a: b('hi-a'), b: b('hi-b'), z: { x: z.left, y: z.top, s: z.width }, n: _hiOpen.rec.picks.length };
        });
        if (st.end) break;
        if (st.wait || st.a.vis !== 'visible') { await sleep(30); continue; }
        if (!strayDone && st.n === 3) { strayDone = true; await touch(st.z.x + 6, st.z.y + st.z.s / 2, 40); await sleep(60); }   // a press inside the square but on neither word
        const pick = PREF(st.a.w) > PREF(st.b.w) ? st.a : st.b, hold = 70 + (n * 13) % 90;
        await sleep(150 + (n * 31) % 200);
        await touch(pick.x, pick.y, hold); did.push([st.a.w, st.b.w, pick.w, hold, st.z]); n++;
        await page.waitForFunction(k => !_hiOpen || _hiOpen.rec.picks.length >= k, n, { timeout: 5000 });
      }
      const r = await page.evaluate(HK => ({ all: JSON.parse(localStorage.getItem(HK) || '[]'), end: document.getElementById('hi-end-text').textContent, csv: hiCSV(hiLoad()) }), HK);
      const rec = r.all[0];
      ok(T + 'one record, done', r.all.length === 1 && rec.type === 'yes' && rec.end === 'done' && rec.done > rec.t, JSON.stringify(rec && { end: rec.end, n: rec.picks.length }));
      ok(T + 'the yes words: the 15 the sessions answered yes', rec.words.length === 15 && rec.words.every(w => WORDS.indexOf(w) < 15), rec.words.join(' '));
      same(T + 'every pick saved, as made', rec.picks.map(p => [p.top, p.bot, p.w].sort().join()), did.map(d => [d[0], d[1], d[2]].sort().join()));
      ok(T + 'between 14 and 50 picks for 15 words', rec.picks.length >= 14 && rec.picks.length <= 50, rec.picks.length);
      ok(T + 'decision times above 0, each hold its own', rec.picks.every((p, i) => p.rt > 0 && p.hold - did[i][3] >= -5 && p.hold - did[i][3] <= 300 && p.up === 'u'), JSON.stringify(rec.picks.map(p => [p.rt, p.hold, p.up])));
      ok(T + 'top or bottom at random: the chosen word was on top sometimes and at the bottom sometimes', rec.picks.some(p => p.w === p.top) && rec.picks.some(p => p.w === p.bot));
      ok(T + 'places inside the square, top above bottom, the gap logged', rec.picks.every(p => p.ty >= 100 && p.ty <= 400 && p.by >= 600 && p.by <= 900 && p.tx >= 300 && p.tx <= 700 && p.bx >= 300 && p.bx <= 700 && p.gap === p.by - p.ty), JSON.stringify(rec.picks[0]));
      ok(T + 'places on the screen too, and where the press landed', rec.picks.every(p => p.tvy < p.bvy && p.px >= 0 && p.px <= 1000 && p.py >= 0 && p.py <= 1000 && p.in === 't'));
      ok(T + 'the square kept, inside the screen', rec.sq && rec.sq.s > 200 && rec.sq.x >= 0 && rec.sq.x + rec.sq.s <= 400 && rec.vp === '400x760', JSON.stringify(rec.sq));
      ok(T + 'the press on neither word kept as stray, not as a pick', rec.stray.length >= 1 && rec.stray[0].x < 200, JSON.stringify(rec.stray));
      // the chooser's order comes back from the picks alone
      const sorted = [rec.order[0]]; let k = 1, lo = 0, hi = 1, p = 0;
      while (k < rec.order.length) { if (lo >= hi) { sorted.splice(lo, 0, rec.order[k]); k++; lo = 0; hi = sorted.length; continue; } const mid = (lo + hi) >> 1; if (rec.picks[p].w === rec.order[k]) hi = mid; else lo = mid + 1; p++; }
      same(T + 'the order rebuilt from the picks is the chooser\'s', sorted, rec.words.slice().sort((a, b) => PREF(b) - PREF(a)));
      const shown = await page.evaluate(() => document.getElementById('hi-end').innerText + '\n' + document.getElementById('hier-content').innerText);
      ok(T + 'nothing on screen ranks the words: no test word shown once a test is over', !WORDS.some(w => new RegExp('\\b' + w + '\\b', 'i').test(shown)) && !/#\s*1\b|\b1(st|er|re)\b/i.test(shown), shown.slice(0, 300));
      ok(T + 'CSV: a row per pick, per stray press and per event', r.csv.split('\n').length === 1 + rec.picks.length + rec.stray.length + rec.ev.length);
      ok(T + 'the record says how many sessions the words came from, and when the slider last moved', rec.ns === 3 && rec.slider.last >= rec.slider.ms, JSON.stringify([rec.ns, rec.slider]));
      await page.evaluate(() => hiClose());

      // the no test: black; a left swipe does nothing; Escape stops it after 3 picks
      await page.click('#hier-content .hi-test-no');
      same(T + 'no test: black screen', await page.evaluate(() => getComputedStyle(document.getElementById('hi-screen')).backgroundColor), 'rgb(0, 0, 0)');
      await touch(tr.x + tr.w * 0.8, tr.y + tr.h / 2, 60); await sleep(100); await page.click('#hi-go');
      for (let i = 0; i < 3; i++) {
        await page.waitForFunction(() => _hiOpen && _hiOpen.shown != null && !_hiOpen.busy && _hiOpen.cur && getComputedStyle(document.getElementById('hi-a')).visibility === 'visible', null, { timeout: 5000 });
        const b = await page.evaluate(() => { const r = document.getElementById('hi-a').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        await sleep(200); await touch(b.x, b.y, 80);
        await page.waitForFunction(k => _hiOpen.rec.picks.length >= k, i + 1, { timeout: 5000 });
        if (i === 0) {   // a left swipe across the screen, the kind that closes a panel elsewhere in the app
          await sleep(300);
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 380, y: 700, id: 1 }] });
          for (const x of [300, 200, 100, 20]) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 700, id: 1 }] }); await sleep(15); }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(200);
          same(T + 'a left swipe does nothing during a test', await page.evaluate(() => [!!_hiOpen && !_hiOpen.rec.done, getComputedStyle(document.getElementById('hi-screen')).display, document.getElementById('dashboard-panel').style.display]), [true, 'flex', 'flex']);
        }
      }
      await sleep(400); await page.keyboard.press('Escape'); await sleep(100);
      const q = await page.evaluate(HK => JSON.parse(localStorage.getItem(HK))[0], HK);
      same(T + 'Escape stops the test and keeps the picks made', [q.type, q.end, q.picks.length, Math.abs(q.slider.v - 800) <= 30], ['no', 'quit', 3, true]);
      same(T + 'the end screen up, the dashboard still behind it', await page.evaluate(() => [document.getElementById('hi-end').style.display, document.getElementById('dashboard-panel').style.display]), ['flex', 'flex']);
      await page.click('.hi-quit'); await sleep(100);
      same(T + 'QUIT on the end screen closes it; the dashboard stays', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-screen')).display, document.getElementById('dashboard-panel').style.display, !!_hiOpen]), ['none', 'flex', false]);

      // the slowest test: the screen turned during it, then the phone's Back button
      await page.click('#hier-content .hi-test-slow');
      await touch(tr.x + tr.w * 0.5, tr.y + tr.h / 2, 60); await sleep(100); await page.click('#hi-go');
      const pickA = async k => {
        await page.waitForFunction(() => _hiOpen && _hiOpen.shown != null && !_hiOpen.busy && _hiOpen.cur && getComputedStyle(document.getElementById('hi-a')).visibility === 'visible', null, { timeout: 5000 });
        const b = await page.evaluate(() => { const r = document.getElementById('hi-a').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        await sleep(200); await touch(b.x, b.y, 80);
        await page.waitForFunction(k => _hiOpen.rec.picks.length >= k, k, { timeout: 5000 });
      };
      await pickA(1);
      await page.setViewportSize({ width: 760, height: 400 }); await sleep(300);
      await pickA(2);
      await page.waitForFunction(() => _hiOpen && _hiOpen.shown != null && _hiOpen.cur, null, { timeout: 5000 });   // the pair after the turn
      const turned = await page.evaluate(() => ({ ev: _hiOpen.rec.ev, sq: _hiOpen.rec.sq, z: document.getElementById('hi-zone').getBoundingClientRect().width }));
      ok(T + 'a turned screen is logged and the next pair gets a new square', turned.ev.some(e => e.k === 'r' && e.d === '760x400') && turned.sq.s === Math.round(Math.min(760 * 0.9, 400 * 0.62, 440)) && Math.round(turned.z) === turned.sq.s, JSON.stringify(turned));
      await page.setViewportSize({ width: 400, height: 760 }); await sleep(300);
      await page.evaluate(() => history.back()); await sleep(300);
      const bk = await page.evaluate(HK => ({ rec: JSON.parse(localStorage.getItem(HK))[0], end: document.getElementById('hi-end').style.display, dash: document.getElementById('dashboard-panel').style.display }), HK);
      same(T + 'the phone\'s Back button stops the test, keeps its picks, the dashboard stays', [bk.rec.type, bk.rec.end, bk.rec.picks.length, bk.end, bk.dash], ['slow', 'quit', 2, 'flex', 'flex']);
      await page.evaluate(() => history.back()); await sleep(300);
      same(T + 'Back again closes the end screen; the dashboard stays', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-screen')).display, document.getElementById('dashboard-panel').style.display]), ['none', 'flex']);
      const counts = await page.evaluate(() => ['yes', 'no', 'slow'].map(t => document.querySelector('#hier-content .hi-test-' + t + ' .hi-test-sub').textContent));
      ok(T + 'only the finished test counts as done', /1×/.test(counts[0]) && !/×/.test(counts[1]) && !/×/.test(counts[2]), JSON.stringify(counts));

      // a small phone: the four tabs' text fits
      await page.setViewportSize({ width: 360, height: 740 }); await page.evaluate(() => document.fonts.ready); await sleep(200);
      const fit = await page.evaluate(() => [...document.querySelectorAll('.dashboard-tab')].map(b => [b.textContent.trim(), b.scrollWidth, b.clientWidth]));
      ok(T + 'four tabs, each one\'s text inside it at 360 pixels wide', fit.length === 4 && fit.every(([, s, c]) => s <= c + 1), JSON.stringify(fit));
      await page.setViewportSize({ width: 400, height: 760 });
      same(T + 'the session store untouched', await page.evaluate(LS => localStorage.getItem(LS), LS), before);
      same(T + 'no script error', errors, []);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `v3ktor hierarchy: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
