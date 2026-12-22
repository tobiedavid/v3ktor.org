// The V3KTOR instrument's Hierarchy (1.8.0: four tests, a goal screen and practice pairs the first time), in a real browser, English and French, with made-up sessions and real touches:
// TEST on the home menu opens a choice, WORD SESSION (the usual session) and HIERARCHY, locked with 2 sessions and open with
// 3, laid out to fit a 320-pixel phone; four tests; the yes test on a white background asking for the most positive word, the no test on black
// asking for the most negative, the slowest no on dark grey; the first test opens on the goal screen and three practice pairs kept apart
// from the picks, later tests don't; WHAT IT'S FOR shows the goal screen again; the slider must be touched
// before the test starts; a steady chooser (one fixed preference) goes through a whole test, picking by touch, with one press
// outside the words; every pick is saved raw with its decision time, hold, places and gap, the top word random; the
// chooser's own order comes back from the picks alone, and the dashboard's HIERARCHY tab shows exactly that order; a left
// swipe during a test does nothing; the two-bar pause button, Escape and the phone's Back button pause a test as in the
// word session (CONTINUE shows the pair again, STOP ends it with its picks kept, taps on the paused screen aren't stray; the choice screen
// stays behind), and a stopped test is not counted as done; a turned screen is logged and gets a new square; the four tabs'
// text fits a 360-pixel-wide phone; the session store is never touched.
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
// made-up sessions: 50 words; the first 25 mostly yes, the rest mostly no, each with its own usual speed, slower down the list
const WORDS = ('anchor bond craft dawn ember forge grain harbor iron journey keel lantern meadow north orchard pillar quarry ridge stone timber umber vessel willow yarrow zenith ' +
  'ashen brine cinder dusk ebb fallow gale hearth isle juniper kindle loam moor nettle oak pebble quill rook sage thistle upland vale wren yew zephyr').split(' ');
const PRAC = { en: ['bread', 'river', 'stone', 'morning', 'road', 'light'], fr: ['pain', 'rivière', 'pierre', 'matin', 'route', 'lumière'] };
function sessions(n) {
  return Array.from({ length: n }, (_, s) => ({ ts: Date.UTC(2026, 11, 1 + s, 16), mode: 'standard', complete: 1, n: 30, pos: 15, neg: 15, rt: 650, cfl: 0, vad: [50, 50, 50],
    posWords: [], negWords: [], cflWords: [], fastWords: [], resp: WORDS.map((w, i) => [w, (i < 25) !== (i === s + 3) ? 1 : 0, 480 + i * 11 + s, 0]) }));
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
      const prep = async n => {
        await page.evaluate(([LS, S]) => {
          CFG.showIntro = false; CFG.privacy = true;
          for (const id of ['invitation', 'briefing']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
          document.documentElement.removeAttribute('data-first-launch');   // the intro a first launch plays, skipped
          localStorage.setItem(LS, JSON.stringify(S)); hiChoiceClose(); showMenu();
        }, [LS, sessions(n)]);
        await sleep(150); await page.click('#menu .sbtn'); await sleep(150);
        return page.evaluate(() => { const c = document.getElementById('hi-choice'), h = document.getElementById('hi-choice-hier'), w = c.querySelector('.sbtn');
          return { choice: getComputedStyle(c).display, menuHidden: document.getElementById('menu').classList.contains('hid'), word: w && w.textContent, hier: h && !h.disabled, text: c.innerText }; });
      };
      const two = await prep(2);
      same(T + 'TEST opens the choice; HIERARCHY locked with 2 sessions', [two.choice, two.menuHidden, two.word, two.hier, /2 (of|sur) 3/.test(two.text)], ['flex', true, lang === 'fr' ? 'SESSION DE MOTS' : 'WORD SESSION', false, true]);
      await page.keyboard.press('Escape'); await sleep(150);
      same(T + 'Escape on the choice goes back to the home menu', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-choice')).display, document.getElementById('menu').classList.contains('hid')]), ['none', false]);
      const three = await prep(3);
      same(T + 'open with 3 sessions', [three.choice, three.hier], ['flex', true]);
      // a small phone: WORD SESSION on one line, like TEST on the home menu; the test list scrolls from its top
      await page.setViewportSize({ width: 320, height: 568 }); await page.evaluate(() => document.fonts.ready); await sleep(200);
      const small = await page.evaluate(() => { const w = document.querySelector('#hi-choice .sbtn'), t = document.querySelector('#menu .sbtn'); return [w.getBoundingClientRect().height, t.getBoundingClientRect().height || 0]; });
      ok(T + 'WORD SESSION on one line at 320 pixels', small[0] < 60, JSON.stringify(small));
      await page.click('#hi-choice-hier'); await sleep(150);
      const top = await page.evaluate(() => { const c = document.getElementById('hi-choice'); c.scrollTop = 0; return document.querySelector('#hi-choice .panel-title').getBoundingClientRect().top; });
      ok(T + 'the test list starts on screen at 320 x 568 (nothing cut above)', top >= 0, top);
      await page.setViewportSize({ width: 400, height: 760 }); await sleep(200);
      same(T + 'HIERARCHY lists the four tests, all open', await page.evaluate(() => [...document.querySelectorAll('#hi-choice .hi-test')].map(b => [b.querySelector('.hi-sw').className.replace('hi-sw hi-sw-', ''), !b.disabled])), [['yes', true], ['syes', true], ['no', true], ['sno', true]]);
      const before = await page.evaluate(LS => localStorage.getItem(LS), LS);

      // the yes test, run to the end
      await page.click('#hi-choice .hi-test:has(.hi-sw-yes)');
      const goal = await page.evaluate(() => { const g = document.getElementById('hi-goal'); return [getComputedStyle(g).display, g.querySelector('.mood-hint-title').textContent, g.querySelectorAll('.mood-hint-text').length]; });
      same(T + 'the first test opens on the goal screen', goal, ['flex', lang === 'fr' ? 'À QUOI SERT CE TEST' : 'WHAT THIS TEST IS FOR', 3]);
      await sleep(400); await page.click('#hi-goal .hi-goal-ok'); await sleep(100);
      same(T + 'GOT IT closes it, the test is still there', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-goal')).display, !!_hiOpen, _hiOpen.rec.goal >= 300]), ['none', true, true]);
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
          return { a: b('hi-a'), b: b('hi-b'), z: { x: z.left, y: z.top, s: z.width }, n: _hiOpen.rec.picks.length, all: _hiOpen.rec.picks.length + _hiOpen.rec.practice.length,
            prompt: document.getElementById('hi-prompt').textContent, note: document.getElementById('hi-note').textContent };
        });
        if (st.end) break;
        if (st.wait || st.a.vis !== 'visible') { await sleep(30); continue; }
        if (st.all === 0) same(T + 'the first pair: practice 1 of 3, under the positive prompt', [st.prompt, st.note], [lang === 'fr' ? 'CHOISISSEZ LE MOT LE PLUS POSITIF POUR VOUS' : 'CHOOSE THE MOST POSITIVE WORD TO YOU', lang === 'fr' ? 'essai 1 sur 3 · ne compte pas' : 'practice 1 of 3 · not counted']);
        if (st.all === 3) same(T + 'after three practice pairs, the test\'s own pairs, no practice line', [WORDS.includes(st.a.w) && WORDS.includes(st.b.w), st.note], [true, '']);
        if (!strayDone && st.n === 3) { strayDone = true; await touch(st.z.x + 6, st.z.y + st.z.s / 2, 40); await sleep(60); }   // a press inside the square but on neither word
        const pick = PREF(st.a.w) > PREF(st.b.w) ? st.a : st.b, hold = 70 + (n * 13) % 90;
        await sleep(150 + (n * 31) % 200);
        await touch(pick.x, pick.y, hold); did.push([st.a.w, st.b.w, pick.w, hold, st.z]); n++;
        await page.waitForFunction(k => !_hiOpen || _hiOpen.rec.picks.length + _hiOpen.rec.practice.length >= k, n, { timeout: 5000 });
      }
      const r = await page.evaluate(HK => ({ all: JSON.parse(localStorage.getItem(HK) || '[]'), end: document.getElementById('hi-end-text').textContent, csv: hiCSV(hiLoad()) }), HK);
      const rec = r.all[0];
      ok(T + 'one record, done', r.all.length === 1 && rec.type === 'yes' && rec.end === 'done' && rec.done > rec.t, JSON.stringify(rec && { end: rec.end, n: rec.picks.length }));
      ok(T + 'the yes words: the 20 fastest of the 25 the sessions answered yes', rec.words.length === 20 && rec.words.every(w => WORDS.indexOf(w) < 20), rec.words.join(' '));
      ok(T + 'record version 2, rule 2, the positive prompt', rec.v === 2 && rec.sel === 2 && rec.q === 'pos', JSON.stringify([rec.v, rec.sel, rec.q]));
      same(T + 'the three practice pairs kept apart, flagged, on the practice words', rec.practice.map(p => [p.pr, PRAC[lang].includes(p.top) && PRAC[lang].includes(p.bot)]), [[1, true], [1, true], [1, true]]);
      same(T + 'every pick saved, as made, after the practice', rec.practice.concat(rec.picks).map(p => [p.top, p.bot, p.w].sort().join()), did.map(d => [d[0], d[1], d[2]].sort().join()));
      ok(T + 'between 19 and 69 picks for 20 words', rec.picks.length >= 19 && rec.picks.length <= 69, rec.picks.length);
      ok(T + 'decision times above 0, each hold its own', rec.picks.every((p, i) => p.rt > 0 && p.hold - did[i + 3][3] >= -5 && p.hold - did[i + 3][3] <= 300 && p.up === 'u'), JSON.stringify(rec.picks.map(p => [p.rt, p.hold, p.up])));
      ok(T + 'top or bottom at random: the chosen word was on top sometimes and at the bottom sometimes', rec.picks.some(p => p.w === p.top) && rec.picks.some(p => p.w === p.bot));
      ok(T + 'places inside the square, top above bottom, the gap logged', rec.picks.every(p => p.ty >= 100 && p.ty <= 400 && p.by >= 600 && p.by <= 900 && p.tx >= 300 && p.tx <= 700 && p.bx >= 300 && p.bx <= 700 && p.gap === p.by - p.ty), JSON.stringify(rec.picks[0]));
      ok(T + 'places on the screen too, and where the press landed', rec.picks.every(p => p.tvy < p.bvy && p.px >= 0 && p.px <= 1000 && p.py >= 0 && p.py <= 1000 && p.in === 't'));
      ok(T + 'the square kept, inside the screen', rec.sq && rec.sq.s > 200 && rec.sq.x >= 0 && rec.sq.x + rec.sq.s <= 400 && rec.vp === '400x760', JSON.stringify(rec.sq));
      ok(T + 'the press on neither word kept as stray, not as a pick', rec.stray.length >= 1 && rec.stray[0].x < 200, JSON.stringify(rec.stray));
      // the chooser's order comes back from the picks alone
      const sorted = [rec.order[0]]; let k = 1, lo = 0, hi = 1, p = 0;
      while (k < rec.order.length) { if (lo >= hi) { sorted.splice(lo, 0, rec.order[k]); k++; lo = 0; hi = sorted.length; continue; } const mid = (lo + hi) >> 1; if (rec.picks[p].w === rec.order[k]) hi = mid; else lo = mid + 1; p++; }
      same(T + 'the order rebuilt from the picks is the chooser\'s', sorted, rec.words.slice().sort((a, b) => PREF(b) - PREF(a)));
      const shown = await page.evaluate(() => document.getElementById('hi-end').innerText + '\n' + document.getElementById('hi-choice').innerText);
      ok(T + 'nothing on screen ranks the words: no test word shown once a test is over', !WORDS.some(w => new RegExp('\\b' + w + '\\b', 'i').test(shown)) && !/#\s*1\b|\b1(st|er|re)\b/i.test(shown), shown.slice(0, 300));
      ok(T + 'CSV: a row per practice pick, per pick, per stray press and per event', r.csv.split('\n').length === 1 + rec.practice.length + rec.picks.length + rec.stray.length + rec.ev.length);
      { const rows = r.csv.split('\n'), h = rows[0].split(','), pc = h.indexOf('practice'), rw = h.indexOf('row');
        same(T + 'CSV: the practice column marks the three practice picks', rows.slice(1).filter(l => l.split(',')[rw] === 'practice').map(l => l.split(',')[pc]), ['1', '1', '1']); }
      ok(T + 'the record says how many sessions the words came from, and when the slider last moved', rec.ns === 3 && rec.slider.last >= rec.slider.ms, JSON.stringify([rec.ns, rec.slider]));
      await page.evaluate(() => hiClose());

      // the no test: black; no pause button before START; a left swipe does nothing; Escape pauses it after 3 picks, STOP ends it
      await page.click('#hi-choice .hi-test:has(.hi-sw-no)');
      same(T + 'no pause button before START', await page.evaluate(() => getComputedStyle(document.getElementById('hi-pause-btn')).display), 'none');
      same(T + 'no test: black screen, no goal screen the second time', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-screen')).backgroundColor, getComputedStyle(document.getElementById('hi-goal')).display]), ['rgb(0, 0, 0)', 'none']);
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
          same(T + 'a left swipe does nothing during a test', await page.evaluate(() => [!!_hiOpen && !_hiOpen.rec.done, getComputedStyle(document.getElementById('hi-screen')).display, document.getElementById('hi-choice').style.display]), [true, 'flex', 'flex']);
        }
      }
      await sleep(400); await page.keyboard.press('Escape'); await sleep(100);
      same(T + 'Escape pauses the test: the paused screen, no pair, nothing ended', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-pause')).display, getComputedStyle(document.getElementById('hi-a')).visibility, _hiOpen.rec.done, _hiOpen.rec.ev.slice(-1)[0].k + ':' + _hiOpen.rec.ev.slice(-1)[0].d]), ['flex', 'hidden', null, 'p:k']);
      await page.keyboard.press('Escape'); await sleep(100);
      same(T + 'Escape on the paused screen does nothing', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-pause')).display, _hiOpen.rec.done]), ['flex', null]);
      const strays0 = await page.evaluate(() => _hiOpen.rec.stray.length);
      const stopB = await page.evaluate(() => { const r = document.querySelectorAll('#hi-pause .pause-btn-item')[1].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await touch(stopB.x, stopB.y, 60); await sleep(150);
      const q = await page.evaluate(HK => JSON.parse(localStorage.getItem(HK))[0], HK);
      same(T + 'STOP ends the test and keeps the picks made; no practice the second time; the negative prompt', [q.type, q.end, q.picks.length, Math.abs(q.slider.v - 800) <= 30, q.practice.length, q.q, q.goal], ['no', 'quit', 3, true, 0, 'neg', null]);
      same(T + 'the tap on STOP is not a stray press', q.stray.length, strays0);
      same(T + 'the end screen up, no pause button, the choice still behind it', await page.evaluate(() => [document.getElementById('hi-end').style.display, getComputedStyle(document.getElementById('hi-pause-btn')).display, document.getElementById('hi-choice').style.display]), ['flex', 'none', 'flex']);
      await page.click('#hi-end .hi-btn'); await sleep(100);
      same(T + 'BACK on the end screen closes it; the choice stays', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-screen')).display, document.getElementById('hi-choice').style.display, !!_hiOpen]), ['none', 'flex', false]);

      // the slowest no test (dark grey): the screen turned during it, then the phone's Back button
      await page.click('#hi-choice .hi-test:has(.hi-sw-sno)');
      { const sn = await page.evaluate(() => [getComputedStyle(document.getElementById('hi-screen')).backgroundColor, _hiOpen.rec.words]);
        same(T + 'slowest no: dark grey screen, the 5 slowest no words', [sn[0], sn[1].length, sn[1].every(w => WORDS.indexOf(w) >= 45)], ['rgb(58, 58, 55)', 5, true]); }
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
      // the two-bar pause button, by touch, then CONTINUE: the same pair again, and the pick after it is marked
      const pair0 = await page.evaluate(() => [_hiOpen.cur.top, _hiOpen.cur.bot].sort().join());
      const pbr = await page.evaluate(() => { const r = document.getElementById('hi-pause-btn').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await touch(pbr.x, pbr.y, 60); await sleep(150);
      same(T + 'the pause button pauses the test, and its tap is not a stray press', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-pause')).display, _hiOpen.rec.ev.slice(-1)[0].k + ':' + _hiOpen.rec.ev.slice(-1)[0].d, _hiOpen.rec.stray.length]), ['flex', 'p:b', 0]);
      const contB = await page.evaluate(() => { const r = document.querySelectorAll('#hi-pause .pause-btn-item')[0].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await touch(contB.x, contB.y, 60); await sleep(100);
      await page.waitForFunction(() => _hiOpen && _hiOpen.shown != null && _hiOpen.cur, null, { timeout: 5000 });
      same(T + 'CONTINUE shows the same pair again; the tap on it is not a stray press', await page.evaluate(() => [[_hiOpen.cur.top, _hiOpen.cur.bot].sort().join(), _hiOpen.rec.ev.slice(-1)[0].k, _hiOpen.rec.stray.length]), [pair0, 'c', 0]);
      await pickA(3);
      same(T + 'the pick after CONTINUE is marked after_pause', await page.evaluate(() => [_hiOpen.rec.picks[2].ap, _hiOpen.rec.picks[1].ap]), [1, undefined]);
      await page.evaluate(() => history.back()); await sleep(300);
      same(T + 'the phone\'s Back button pauses the test', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-pause')).display, _hiOpen.rec.done]), ['flex', null]);
      await page.click('#hi-pause .pause-btn-item.ghost'); await sleep(150);
      const bk = await page.evaluate(HK => ({ rec: JSON.parse(localStorage.getItem(HK))[0], end: document.getElementById('hi-end').style.display, dash: document.getElementById('hi-choice').style.display }), HK);
      same(T + 'STOP after Back: picks kept, the choice stays', [bk.rec.type, bk.rec.end, bk.rec.picks.length, bk.end, bk.dash], ['sno', 'quit', 3, 'flex', 'flex']);
      await page.evaluate(() => history.back()); await sleep(300);
      same(T + 'Back again closes the end screen; the choice stays', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-screen')).display, document.getElementById('hi-choice').style.display]), ['none', 'flex']);
      const counts = await page.evaluate(() => ['yes', 'syes', 'no', 'sno'].map(t => document.querySelector('#hi-choice .hi-test:has(.hi-sw-' + t + ') .hi-test-sub').textContent));
      ok(T + 'only the finished test counts as done', /1×/.test(counts[0]) && counts.slice(1).every(c => !/×/.test(c)), JSON.stringify(counts));
      // WHAT IT'S FOR shows the goal screen again; Escape closes it and the list stays
      await page.click('#hi-why'); await sleep(100);
      same(T + 'WHAT IT\'S FOR shows the goal screen', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-goal')).display, !!_hiOpen]), ['flex', false]);
      await page.keyboard.press('Escape'); await sleep(100);
      same(T + 'Escape closes it; the test list stays', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-goal')).display, document.getElementById('hi-choice').style.display, document.querySelectorAll('#hi-choice .hi-test').length]), ['none', 'flex', 4]);

      // the dashboard's HIERARCHY tab: the order the yes test came to, which is the chooser's own; the stopped tests have none
      await page.evaluate(() => { hiChoiceClose(); openDashboard(); switchDashboardTab('hier'); }); await sleep(150);
      const tab = await page.evaluate(() => ({ yes: [...document.querySelectorAll('#hier-content .hi-order:has(.hi-sw-yes) li')].map(l => l.textContent.replace(/^\d+/, '')),
        no: document.querySelectorAll('#hier-content .hi-order:has(.hi-sw-no) li').length, slow: document.querySelectorAll('#hier-content .hi-order:has(.hi-sw-sno) li').length, cards: document.querySelectorAll('#hier-content .hi-order').length,
        meta: document.querySelector('#hier-content .hi-order:has(.hi-sw-yes) .hi-order-meta').textContent, cites: document.querySelectorAll('#hier-content .hi-cite').length,
        exp: !document.querySelector('#hier-content .hi-export').disabled, tests: document.querySelectorAll('#hier-content .hi-test').length, text: document.getElementById('hier-content').innerText }));
      same(T + 'the tab shows the yes test\'s order, the chooser\'s own, 1 to ' + rec.words.length, tab.yes, rec.words.slice().sort((a, b) => PREF(b) - PREF(a)).map(w => w.toUpperCase()));
      same(T + 'stopped tests show no order; credits and EXPORT PICKS there; no test runs from the tab', [tab.no, tab.slow, tab.cards, tab.cites, tab.exp, tab.tests], [0, 0, 4, 7, true, 0]);
      ok(T + 'the order\'s line says the day and how many sessions', /\b[23]\.\d\/10\b/.test(tab.meta) && /3 sessions/.test(tab.meta), tab.meta);
      ok(T + 'nothing says no ranking is shown', !/no ranking|aucun classement/i.test(tab.text));

      // a small phone: the four tabs' text fits; the order is one column so long words read in full
      await page.setViewportSize({ width: 360, height: 740 }); await page.evaluate(() => document.fonts.ready); await sleep(200);
      same(T + 'one column at 360 pixels', await page.evaluate(() => getComputedStyle(document.querySelector('#hier-content .hi-order ol')).columnCount), '1');
      const fit = await page.evaluate(() => [...document.querySelectorAll('.dashboard-tab')].map(b => [b.textContent.trim(), b.scrollWidth, b.clientWidth]));
      ok(T + 'four tabs, each one\'s text inside it at 360 pixels wide', fit.length === 4 && fit.every(([, s, c]) => s <= c + 1), JSON.stringify(fit));
      await page.setViewportSize({ width: 400, height: 760 });
      // WORD SESSION starts the usual session, as TEST did before
      await page.evaluate(() => closeDashboard()); await sleep(150); await page.click('#menu .sbtn'); await sleep(150); await page.click('#hi-choice .sbtn'); await sleep(150);
      same(T + 'WORD SESSION: the choice closes and the usual session notice opens', await page.evaluate(() => [getComputedStyle(document.getElementById('hi-choice')).display, document.getElementById('disclaimer').classList.contains('hid'), document.getElementById('menu').classList.contains('hid')]), ['none', false, true]);
      await page.evaluate(() => showMenu());
      same(T + 'the session store untouched', await page.evaluate(LS => localStorage.getItem(LS), LS), before);
      same(T + 'no script error', errors, []);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `v3ktor hierarchy: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
