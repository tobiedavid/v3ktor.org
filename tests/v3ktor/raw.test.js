// The V3KTOR instrument's press-by-press log (1.5.0) and its events (1.6.0), in a real browser, English and French: a real
// session, answered with real touches of known lengths and places, the eight thumb-check arrows, one word left to time out, one
// pause that drops the word on screen, the breaks between sets, a press between arrows, a press between words and a swipe.
// The saved session carries one log entry per word served, in the order served (warm-up words, the unanswered word and the
// dropped word included), each answer with its own hold and the time its word's clock started; the word-by-word answers (resp)
// are the same answers as before; each press keeps where it landed; the events hold every arrow, the pause, both breaks and the
// presses that answered nothing; the CSV export writes the log, the events and the saved counts as they are, and reads them back exactly.
//   node tests/v3ktor/raw.test.js      (needs Playwright with Chromium)
//   V3K_ROOT=<a V3KTOR checkout> node tests/v3ktor/raw.test.js      the same checks on the instrument's own repository
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const OWN = process.env.V3K_ROOT, ROOT = OWN || path.join(__dirname, '..', '..');
const PAGES = OWN ? [['en', '/v3ktor_eng.html'], ['fr', '/v3ktor_fr.html']] : [['en', '/v3ktor/app/'], ['fr', '/v3ktor/fr/app/']];
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } };
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 400) + '\n     want ' + JSON.stringify(want).slice(0, 400));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TOTAL = 26, BATCH = 10, TIMEOUT_AT = 6, PAUSE_AT = 9;   // words: 1-10, break, 11-20, break, 21-26

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const [lang, at] of PAGES) {
      const T = `[${lang}] `, ctx = await browser.newContext({ viewport: { width: 400, height: 760 }, hasTouch: true, serviceWorkers: 'block' });
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(srv.url + at, { waitUntil: 'load' }); await page.waitForTimeout(400);
      const cdp = await ctx.newCDPSession(page);
      const touch = async (x, hold, y = 520) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
        await sleep(hold);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      const swipe = async () => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 400, id: 1 }] });
        await sleep(30); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 220, y: 405, id: 1 }] });
        await sleep(30); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      await page.evaluate(([n, b]) => {
        CFG.motor = true; CFG.privacy = true; CFG.showIntro = false; CFG.ci = false;
        for (const id of ['invitation', 'briefing', 'disclaimer']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
        TOTAL = n; BATCH = b; BREAK_SECS = 1; _launchCalibrationCore();
      }, [TOTAL, BATCH]);
      const did = [];   // what this test did to each word, in order: [word, 'p'|'n'|'' , hold ms, flag, x]
      const arrows = [], strays = [];   // each thumb-check arrow: [side shown, hold]; each press that answered nothing: kind
      let paused = false, swiped = false, guard = Date.now() + 150000;
      while (Date.now() < guard) {
        const st = await page.evaluate(() => ({ active: _testActive, awaiting: _awaiting, word: currentWord ? currentWord[0] : null, shown: engine.shownCount, motor: _motor.active }));
        if (!st.active) break;
        if (!st.awaiting || !st.word) { await sleep(40); continue; }
        if (st.motor) {   // a thumb-check arrow: press its side; after the second, press again at once (between arrows)
          const side = st.word === '►' ? 'p' : 'n', hold = 70 + arrows.length * 9; await sleep(250);
          await touch(side === 'p' ? 300 : 100, hold); arrows.push([side, hold]);
          if (arrows.length === 2) { await touch(200, 40); strays.push('m'); }
          await page.waitForFunction(n => !_awaiting || _motor.idx >= n, arrows.length, { timeout: 5000 }); continue;
        }
        if (st.shown === 12 && !swiped) { swiped = true; await sleep(150); await swipe(); strays.push('w'); }
        if (st.shown === TIMEOUT_AT && !did.some(d => d[3] === 'timeout')) {   // leave this one unanswered
          did.push([st.word, '', null, 'timeout']); await page.waitForFunction(w => !_awaiting || !currentWord || currentWord[0] !== w, st.word, { timeout: 8000 }); continue;
        }
        if (st.shown === PAUSE_AT && !paused) {   // pause with the word on screen, then go on: the word is dropped
          paused = true; await sleep(200); await page.evaluate(() => openPause()); await sleep(300); await page.evaluate(() => resumeTest());
          did.push([st.word, '', null, 'drop']); continue;
        }
        await sleep(280 + (did.length * 37) % 300);
        const yes = (did.length * 7) % 3 !== 0, hold = 60 + (did.length * 29) % 120;
        await touch(yes ? 300 : 100, hold);
        did.push([st.word, yes ? 'p' : 'n', hold, '', yes ? 300 : 100]);
        if (st.shown === 4) { await touch(200, 40, 300); strays.push('b'); }   // a second press right after an answer: between words
        await page.waitForFunction(w => !_awaiting || !currentWord || currentWord[0] !== w, st.word, { timeout: 5000 });
      }
      await page.waitForFunction(() => loadSessions().length > 0, null, { timeout: 15000 });
      const r = await page.evaluate(() => {
        const s = loadSessions()[0], csv = _sessionsToCSV([s]), back = _csvToSessions(csv)[0];
        return { s, csv, back, header: csv.split('\n')[0].split(','), ver: APP_VERSION };
      });
      const s = r.s;
      ok(T + 'the session is saved with its log', !!(s && s.raw && s.raw.v === 2 && typeof s.raw.log === 'string'), JSON.stringify(s && s.raw).slice(0, 200));
      const E = s.raw.log.split('|').map(e => e.split(':'));
      same(T + 'one entry per word served, in the order served, warm-ups, the unanswered word and the dropped word included', E.map(e => e[0]), did.map(d => d[0]));
      same(T + 'each answer as given', E.map(e => e[1]), did.map(d => d[1]));
      const holds = E.map((e, i) => did[i][2] == null ? null : +e[3] - did[i][2]).filter(x => x != null);
      ok(T + 'each tap\'s hold is its own, within a frame or two', holds.length >= 15 && holds.every(x => x >= -5 && x <= 150), JSON.stringify(holds));
      ok(T + 'every tap marked as a tap', E.every((e, i) => (did[i][1] ? e[4] === 't' : e[4] === '')));
      const ti = did.findIndex(d => d[3] === 'timeout'), di = did.findIndex(d => d[3] === 'drop');
      same(T + 'the unanswered word: no answer, no time, its clock kept', [E[ti][1], E[ti][2], E[ti][3], E[ti][5] !== '', E[ti][7]], ['', '', '', true, '']);
      same(T + 'the word dropped at the pause: no answer, flagged x', [E[di][1], E[di][2], E[di][7]], ['', '', 'x']);
      const on = E.map(e => e[5]).filter(x => x !== '').map(Number);
      ok(T + 'the clock runs forward, word after word', on.length >= TOTAL - 1 && on.every((x, i) => i === 0 || x > on[i - 1]), on.join(' '));
      const bIdx = E.map((e, i) => e[7].includes('b') ? i : -1).filter(i => i >= 0);
      same(T + 'the first word after each break is flagged b', bIdx, [BATCH, 2 * BATCH]);
      const gaps = bIdx.map(i => +E[i][5] - +E[i - 1][5]);
      ok(T + 'the break shows in the clock', gaps.every(g => g > 1000), gaps.join(' '));
      // the same answers as the word-by-word record: every resp entry, with its time, is in the log
      const logAns = E.filter(e => e[1]).map(e => [e[0], e[1] === 'p' ? 1 : 0, +e[2]].join());
      ok(T + 'every word-by-word answer (resp) is in the log with the same time', s.resp.every(x => logAns.includes([x[0], x[1], x[2]].join())), JSON.stringify(s.resp.slice(0, 3)));
      ok(T + 'the log holds the three warm-ups that resp leaves out', E.slice(0, 3).every(e => e[1]) && !s.resp.some(x => x[0] === E[0][0]));
      // 1.6.0: where each press landed, and the events
      const Y = Math.round(1000 * 520 / 760);
      same(T + 'each answer keeps where the finger went down and lifted, in thousandths of the screen', E.map(e => e.slice(8, 12)), did.map(d => d[1] ? [String(Math.round(1000 * d[4] / 400)), String(Y), String(Math.round(1000 * d[4] / 400)), String(Y)] : ['', '', '', '']));
      ok(T + 'twelve fields per entry', E.every(e => e.length === 12));
      same(T + 'the log is version 2 and keeps the screen size', [s.raw.v, s.raw.vp], [2, '400x760']);
      const EV = s.raw.ev.split('|').map(e => e.split(':'));
      const M = EV.filter(e => e[0] === 'M'), B = EV.filter(e => e[0] === 'B'), P = EV.filter(e => e[0] === 'P'), S = EV.filter(e => e[0] === 'S');
      same(T + 'every thumb-check arrow, with the side shown and the press', M.map(e => [e[1], e[2]]), arrows.map(a => [a[0], a[0]]));
      ok(T + 'each arrow\'s hold is its own', M.every((e, i) => +e[4] - arrows[i][1] >= -5 && +e[4] - arrows[i][1] <= 150), JSON.stringify(M.map(e => e[4])));
      ok(T + 'arrows come before the first word, in time order', M.every((e, i) => i === 0 || +e[5] > +M[i - 1][5]) && +M[M.length - 1][5] < +E[0][5]);
      same(T + 'arrow positions', M.map(e => e[6]), arrows.map(a => String(Math.round(1000 * (a[0] === 'p' ? 300 : 100) / 400))));
      ok(T + 'both breaks, each with a start before its end and before the first word after it', B.length === 2 && B.every((e, i) => +e[1] < +e[2] && +e[2] <= +E[bIdx[i]][5]), JSON.stringify(B));
      ok(T + 'the pause: opened, then resumed', P.length === 1 && +P[0][1] < +P[0][2] && P[0][3] === 'r', JSON.stringify(P));
      same(T + 'the presses that answered nothing, by kind', S.map(e => e[2]).filter(k => k !== 'b').concat(S.some(e => e[2] === 'b') ? ['b'] : []).sort(), strays.slice().sort());
      ok(T + 'the swipe kept where it started and ended', S.some(e => e[2] === 'w' && e[3] === 's' && e[4] === '250' && e[5] === String(Math.round(1000 * 400 / 760)) && e[6] === '550' && e[7] === String(Math.round(1000 * 405 / 760))), JSON.stringify(S));
      ok(T + 'no screen size change logged when the screen did not change', !EV.some(e => e[0] === 'V'));
      ok(T + 'events in time order', EV.every((e, i) => i === 0 || +(EV[i][0] === 'M' ? EV[i][5] : EV[i][1]) >= +(EV[i - 1][0] === 'M' ? EV[i - 1][5] : EV[i - 1][1])));
      same(T + 'saved counts: five warm-ups answered (three at the start, one after each break), one word dropped at the pause', [s.warm, s.paused, s.rec, s.app], [5, 1, 7, r.ver]);
      ok(T + 'version 1.6.0 or later', /^1\.([6-9])\.|^[2-9]\./.test(r.ver), r.ver);
      // export and import
      ok(T + 'the export names the new columns', ['warm', 'queued', 'paused', 'carry_pct', 'drift_rt_first', 'raw_v', 'raw_t0', 'raw', 'raw_ev', 'raw_vp'].every(c => r.header.includes(c)));
      ok(T + 'the export carries the log and its events as saved', r.csv.includes(s.raw.log) && r.csv.includes(s.raw.ev));
      same(T + 'the import gives back the log and the counts exactly', [r.back.raw, r.back.warm, r.back.queued, r.back.paused, r.back.carry || null, r.back.drift || null],
        [s.raw, s.warm, s.queued, s.paused, s.carry || null, s.drift || null]);
      same(T + 'no script error', errors, []);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `v3ktor raw: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
