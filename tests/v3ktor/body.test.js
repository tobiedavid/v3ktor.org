// The V3KTOR instrument beside the body: on v3ktor.org it can read the day summaries The Patch keeps on the phone (v3k.days.v1)
// and show each session beside its day, split the baseline by it, and carry it in ASK AN AI. In a real browser, English and
// French, with made-up sessions and made-up days: it is off until asked, it only reads the shared entry, the day is the right
// one, the splits count what they say, nothing in the baseline moves, and turning it off erases its copy.
//   node tests/v3ktor/body.test.js      (needs Playwright with Chromium)
//   V3K_ROOT=<a V3KTOR checkout> node tests/v3ktor/body.test.js      the same checks on the instrument's own repository
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const OWN = process.env.V3K_ROOT, ROOT = OWN || path.join(__dirname, '..', '..');
const PAGES = OWN ? [['en', '/v3ktor_eng.html', 'tc_en_v3'], ['fr', '/v3ktor_fr.html', 'tc_fr_v3']] : [['en', '/v3ktor/app/', 'tc_en_v3'], ['fr', '/v3ktor/fr/app/', 'tc_fr_v3']];
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } };
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want));
const pad = n => String(n).padStart(2, '0'), key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

// Twelve sessions at 10:00 on twelve days in a row, and one at 02:00 (which belongs to the day before). Days 1-5 follow a short
// night; days 6-12 a full one. Three or more drinks the day before sessions 3 and 9 only (too few for a split).
const BASE = new Date(2026, 9, 1, 10, 0, 0);          // 1 October 2026, 10:00 local
const dayN = n => { const d = new Date(BASE); d.setDate(d.getDate() + n); return d; };
function patchDay(n) {                                // the summary The Patch writes for day n (0 = the day before the first session)
  const short = n >= 1 && n <= 5, o = { v: 1, day: key(dayN(n)), sleep: short ? 5.5 : 7.5, energy: short ? 2 : 4,
    caffeine: { mg: 190, servings: 2, energyDrinks: 0, last: '14:10', late: false }, sugar: { servings: 1 }, meals: { count: 3, last: '19:00', complete: true },
    alcohol: (n === 2 || n === 8) ? { drinks: 4, level: 'mid', late: true } : { drinks: 0, level: '0', late: null }, crash: n === 4, finished: true, aside: n === 7 };
  if (n === 4) o.crashAt = ['15:00'];
  return o;
}

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const [lang, at, LS] of PAGES) {
      const T = `[${lang}] `, ctx = await browser.newContext({ viewport: { width: 320, height: 760 }, serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.clock.setFixedTime(new Date(2026, 9, 20, 12, 0, 0)); await page.goto(srv.url + at, { waitUntil: 'load' }); await page.waitForTimeout(300);
      // made-up sessions from the instrument's own words: fifty-nine steady words, and one that is a yes after full nights and a no after short ones
      const days = {}; for (let n = 0; n <= 12; n++) days[key(dayN(n))] = { patch: patchDay(n), sollum: { v: 'x', t: 1 } };
      const shared = JSON.stringify(days);
      const words = await page.evaluate(([LS, shared, stamps]) => {
        const W = POOL.slice(0, 60).map(p => p.word || p[0] || p), turn = W[59];
        const sessions = stamps.map(([ts, short], i) => ({ ts, mood: null, state: null, events: null, offAtStart: null, n: 60, pos: short ? 29 : 30, neg: short ? 31 : 30, rt: short ? 700 : 600, cfl: 0,
          vad: short ? [40, 55, 45] : [60, 50, 55], mode: 'standard', complete: 1, rec: 6, posWords: [], negWords: [], cflWords: [], fastWords: [],
          resp: W.map((w, j) => [w, j === 59 ? (short ? 0 : 1) : (j % 2 ? 0 : 1), 500 + 5 * j + (i % 3) * 10, 0]) })).reverse();
        localStorage.setItem(LS, JSON.stringify(sessions));
        localStorage.setItem('tc_settings_v3', JSON.stringify({ privacy: true, showIntro: false }));
        localStorage.setItem('v3k.days.v1', shared); localStorage.setItem('thepatch.v1', JSON.stringify({ tank: { roll: 4 } }));
        return { W, turn };
      }, [LS, shared, [...Array(12).keys()].map(i => [dayN(i + 1).getTime(), i < 5]).concat([[new Date(2026, 9, 6, 2, 0, 0).getTime(), true]])]);
      await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
      const snap = () => page.evaluate(() => JSON.stringify([computeRacine(baselineSessions()), loadOf(baselineSessions())]));
      const before = await snap();

      // off until asked
      let s = await page.evaluate(() => { populateLogView(); return { on: bodyOn(), kept: localStorage.getItem('tc_body_v1'), offer: !!document.querySelector('#saved-list .body-offer'), rows: document.querySelectorAll('#saved-list .hi').length, body: document.getElementById('saved-list').innerHTML.includes(BT.head), exp: bodyExport(baselineSessions()), split: bodySplit(baselineSessions()), lines: bodyLines(baselineSessions()[0].ts).length }; });
      ok(T + 'off until asked: nothing read, nothing kept, nothing shown', !s.on && s.kept === null && !s.body && s.exp === null && s.split === null && s.lines === 0, JSON.stringify(s));
      ok(T + 'the log offers it once, above the 13 sessions', s.offer && s.rows === 13);
      s = await page.evaluate(() => { openSettings(); const st = document.getElementById('body-status').textContent, b = document.getElementById('body-toggle'); closeSettings(); return [st, b.classList.contains('on'), b.getAttribute('aria-pressed')]; });
      ok(T + 'settings say how many of The Patch’s days are on the phone', /13/.test(s[0]) && s[1] === false && s[2] === 'false', s);

      // turned on from the offer
      await page.evaluate(() => { document.querySelector('#saved-list .body-offer button').click(); });
      s = await page.evaluate(([d5, d1]) => { const kept = JSON.parse(localStorage.getItem('tc_body_v1') || 'null'), list = document.getElementById('saved-list');
        return { on: CFG.body, saved: JSON.parse(localStorage.getItem('tc_settings_v3')).body, offer: !!list.querySelector('.body-offer'), n: kept && Object.keys(kept).length, day: kept && kept[d5], first: kept && kept[d1], html: list.innerHTML.includes(BT.head) }; }, [key(dayN(4)), key(dayN(0))]);
      ok(T + 'on: the choice is saved, the offer is gone, the log shows the days', s.on === true && s.saved === true && !s.offer && s.html, JSON.stringify(s));
      same(T + 'its own copy holds 13 days, and only the fields it uses', [s.n, s.day], [13, { s: 5.5, e: 2, c: 2, cl: '14:10', a: 0, al: '0', x: 1, xa: '15:00' }]);
      same(T + 'The Patch’s shared entry is exactly as it was (read, never written)', await page.evaluate(() => localStorage.getItem('v3k.days.v1')), shared);
      same(T + 'the baseline and the load classes are what they were before', await snap(), before);

      // the right day, in words
      const L = await page.evaluate(stamps => stamps.map(ts => bodyLines(ts)), [dayN(4).getTime(), dayN(3).getTime(), dayN(9).getTime(), new Date(2026, 9, 6, 2, 0, 0).getTime(), dayN(7).getTime()]);
      const fr = lang === 'fr', txt = l => l.map(x => x.join(' | ')).join(' || ');
      ok(T + 'day 4: the short night, the caffeine, no drinks, the crash at 15:00, the energy', new RegExp(fr ? '5–6 h de sommeil · 2 portions de caféine, la dernière à 14:10 · aucun verre · crash à 15:00 · énergie 2/5' : '5–6 h sleep · 2 caffeine servings, last at 14:10 · no drinks · crash at 15:00 · energy 2/5').test(txt(L[0])), txt(L[0]));
      ok(T + 'day 3: the drinks are read from the day before', new RegExp(fr ? 'La veille \\| 3–5 verres, tard' : 'The day before \\| 3–5 drinks, late').test(txt(L[1])), txt(L[1]));
      ok(T + 'day 9: a full night, and the drinks of the day before', new RegExp(fr ? '7 h ou plus de sommeil.*La veille \\| 3–5 verres, tard' : '7 h or more sleep.*The day before \\| 3–5 drinks, late').test(txt(L[2])), txt(L[2]));
      same(T + 'a session at 2 a.m. belongs to the day before (The Patch’s day turns at 4)', L[3], L[0]);
      ok(T + 'a day set aside in The Patch says so', new RegExp(fr ? 'mis de côté' : 'set aside').test(txt(L[4])), txt(L[4]));

      // the splits
      const sp = await page.evaluate(() => bodySplit(baselineSessions()));
      const by = id => sp.find(c => c.id === id);
      same(T + 'short nights: 6 sessions against 6 (the day set aside is left out)', [by('short').ready, by('short').a.sessions, by('short').b.sessions], [true, 6, 6]);
      same(T + 'after short nights the turning word goes against itself every time; the others hold', [by('short').a.held, by('short').a.n, by('short').b.pct, by('short').turned], [354, 360, 100, [{ word: words.turn, n: 6, against: 6 }]]);
      same(T + 'the composite and the time are each side’s own', [by('short').a.vad, by('short').b.vad, by('short').a.rt, by('short').b.rt], [[40, 55, 45], [60, 50, 55], 700, 600]);
      same(T + 'drinks: 2 sessions with, so no split is made yet', [by('alc').ready, by('alc').a, by('alc').b], [false, 2, 9]);
      same(T + 'caffeine: nobody on the heavy side', [by('caf').ready, by('caf').a], [false, 0]);
      same(T + 'crash: 2 sessions that day (10:00 and 2 a.m.)', [by('crash').ready, by('crash').a], [false, 2]);

      // on the baseline screen, at 320 pixels
      s = await page.evaluate(turn => { openDashboard(); switchDashboardTab('baseline'); const el = document.getElementById('racine-body');
        const bad = []; el.querySelectorAll('*').forEach(n => { const r = n.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) bad.push(n.className + ' ' + Math.round(r.right)); });
        return { shown: el.classList.contains('show'), rows: el.querySelectorAll('.racine-mood-row').length, text: el.innerText, turn: el.innerText.includes(turn + ' (6/6)'), bad, wide: document.documentElement.scrollWidth <= innerWidth + 1 }; }, words.turn);
      ok(T + 'the baseline shows the split: two rows, the turning word, and what the others still need', s.shown && s.rows === 2 && s.turn && /2/.test(s.text) && s.text.includes('4'), JSON.stringify(s));
      ok(T + 'nothing in it runs off a 320-pixel screen', s.bad.length === 0 && s.wide, JSON.stringify(s.bad));
      s = await page.evaluate(() => { closeDashboard(); openDashboard(); switchDashboardTab('log'); populateLogView(); document.querySelectorAll('#saved-list .hi').forEach((h, i) => { if (i < 3) h.click(); });
        const list = document.getElementById('saved-list'), bad = []; list.querySelectorAll('.hi-detail-words').forEach(n => { const r = n.getBoundingClientRect(); if (r.width && r.right > innerWidth + 1) bad.push(Math.round(r.right)); });
        return { bad, wide: document.documentElement.scrollWidth <= innerWidth + 1 }; });
      ok(T + 'the log with its days open fits a 320-pixel screen', s.bad.length === 0 && s.wide, JSON.stringify(s));

      // in what gets copied
      s = await page.evaluate(() => { try { navigator.clipboard.writeText = () => Promise.resolve(); } catch (e) {} const all = loadSessions(), one = all.find(x => new Date(x.ts).getDate() === 5 && new Date(x.ts).getHours() === 10); return [copyRacineForAI(), buildExport(one), bodyExport(baselineSessions())]; });
      ok(T + 'ASK AN AI carries the block, the split, the turning word, the chance note and the sessions’ days', s[0].includes(s[2]) && s[2].includes(words.turn + ' (6/6)') && /(Chance|Hasard) ?: 1 /.test(s[2]) && s[2].split('\n').filter(l => /^2026-10-/.test(l)).length === 13, s[2]);
      ok(T + 'one session’s export carries its own day', new RegExp(fr ? '\\[CONTEXT\\] Le corps, tel que noté dans La Patch : ce jour-là : 5–6 h de sommeil.*crash à 15:00' : '\\[CONTEXT\\] Body, as logged in The Patch: that day: 5–6 h sleep.*crash at 15:00').test(s[1]), s[1].split('\n').find(l => /CONTEXT\] (Body|Le corps)/.test(l)));

      // The Patch drops old days; the kept copy still has them, and a day it still holds is read fresh
      s = await page.evaluate(([gone, later]) => { const T = JSON.parse(localStorage.getItem('v3k.days.v1')); delete T[gone]; T[later].patch.energy = 5; localStorage.setItem('v3k.days.v1', JSON.stringify(T)); }, [key(dayN(4)), key(dayN(9))]);
      await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
      s = await page.evaluate(stamps => stamps.map(ts => bodyLines(ts).map(x => x.join(' | ')).join(' || ')), [dayN(4).getTime(), dayN(9).getTime()]);
      ok(T + 'a day The Patch has dropped is still shown from the kept copy', /15:00/.test(s[0]), s[0]);
      ok(T + 'a day filled in later is read fresh', /5\/5/.test(s[1]), s[1]);

      // a backup carries the copy; a hand-made one cannot put anything else in it
      s = await page.evaluate(() => { localStorage.setItem('tc_body_v1', JSON.stringify({ '2026-10-05': { s: 5.5, cl: '<img src=x onerror=alert(1)>', xa: '15:00', x: 1, junk: { a: 1 }, al: 'lots' }, 'not-a-day': { s: 1 } })); localStorage.removeItem('v3k.days.v1'); });
      await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
      same(T + 'a kept copy is read through the same narrow door', await page.evaluate(() => bodyDays()), { '2026-10-05': { s: 5.5, x: 1, xa: '15:00' } });

      // off: the copy is erased and nothing shows
      s = await page.evaluate(() => { toggleBody(); populateLogView(); return { on: CFG.body, kept: localStorage.getItem('tc_body_v1'), html: document.getElementById('saved-list').innerHTML.includes(BT.head), offer: !!document.querySelector('#saved-list .body-offer'), exp: bodyExport(baselineSessions()) }; });
      same(T + 'off: its copy is erased, nothing shows, and it doesn’t ask again', s, { on: false, kept: null, html: false, offer: false, exp: null });
      same(T + 'the baseline and the load classes are still what they were', await snap(), before);
      same(T + 'no script error', errors, []);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `v3ktor body: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
