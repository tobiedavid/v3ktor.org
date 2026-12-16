// Patterns 0.2.1: Compare (with its lines over time) and the bench. Made-up days with known answers, so every group can be counted here:
// 30 days to 2026-12-10; every third night is short (5 h, else 8 h); the instrument's sitting says yes to 30 of 40 words on the day after
// a short night and to 10 of 40 on other days; a crash every fifth day; an illness from Nov 20 to 22; a change tested from Dec 1 to 5.
// Checked: a condition, read on the same day and on the next (the split line always on its own days); a mark; a change with before,
// during and after, at "auto", 7 and all days; leaving out days during an illness; no day after the last one held; a mark line as
// "x of n days"; the bench (a change needs a name; the safety facts; it stops; "What I saw" kept in the person's words and removed;
// "Compare" opens before, during and after); example days; both languages; 320 pixels; no tool's key changed.
//   node tests/patterns/compare.test.js      (needs Playwright with Chromium)
'use strict';
const { ZONE } = require('../lib/zone.js');
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } }
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 400) + '\n     want ' + JSON.stringify(want).slice(0, 400));
const END = '2026-12-10', NOW = new Date('2026-12-10T20:00:00-07:00').getTime(), N = 30;
const keyAdd = (k, n) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const at = (k, h) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, h + 7)).getTime(); };
const short = i => i % 3 === 0, key = i => keyAdd(END, -i);
function seed() { const patch = {}, ses = [];
  for (let i = 0; i < N; i++) { const k = key(i);
    patch[k] = { patch: { v: 1, day: k, roll: 4, sleep: short(i) ? 5 : 8, caffeine: { mg: 100 }, alcohol: { drinks: 0 }, crash: i % 5 === 0, load: i % 4 === 0 ? 'heavy' : 'usual', finished: true } };
    const prevShort = i + 1 < N && short(i + 1); ses.push({ t: at(k, 21), n: 40, yes: prevShort ? 30 : 10, no: prevShort ? 10 : 30 }); }
  return { 'v3k.days.v1': JSON.stringify(patch), 'v3k.slot.v3ktor.v1': JSON.stringify({ v: 1, app: 'v3ktor', t: NOW, sessions: ses }) }; }
const EVENTS = [{ id: 'i1', kind: 'ill', from: '2026-11-20', to: '2026-11-22', note: null }, { id: 't1', kind: 'test', from: '2026-12-01', to: '2026-12-05', note: 'No coffee after noon', saw: [] }];
const days = (a, b) => { const o = []; for (let k = a; k <= b; k = keyAdd(k, 1)) o.push(k); return o; };

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch(), SEED = seed();
  try {
    for (const lang of ['en', 'fr']) { const fr = lang === 'fr', T = `[${lang}] `;
      const ctx = await browser.newContext({ viewport: { width: 320, height: 760 }, locale: fr ? 'fr-CA' : 'en-CA', timezoneId: ZONE, serviceWorkers: 'block' });
      const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
      await page.clock.setFixedTime(NOW);
      await page.addInitScript(([s, l, ev]) => { if (!sessionStorage.getItem('s')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('v3ktor-lang', l); localStorage.setItem('v3k.patterns.v1', JSON.stringify({ lang: l, events: ev, mode: 'compare' })); sessionStorage.setItem('s', '1'); } }, [SEED, lang, EVENTS]);
      await page.goto(srv.url + '/patterns/app/'); await page.waitForSelector('.cov');
      const before = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('v3k.') && k !== 'v3k.patterns.v1').map(k => [k, localStorage.getItem(k)])));
      const G = () => page.evaluate(() => { const R = cmpGroups(); return R.G.map(g => ({ name: g.name, days: g.days, src: g.src || null })).concat([{ left: R.left || 0 }]); });
      const med = (id, own) => page.evaluate(([id, own]) => { const R = cmpGroups(); return R.G.map(g => median(((own && g.src) ? g.src : g.days).map(k => model().days[k] ? TR[id].val(model().days[k]) : null).filter(v => v != null))); }, [id, own]);

      // Compare opens on the newest change on the bench (0.2.4), until the person picks a date of their own
      same(T + 'Compare opens on the change being tested', await page.evaluate(() => [S.cmp.ev, document.querySelector('#cmpev').value]), ['t1', 't1']);
      await page.selectOption('#cmpev', ''); await page.waitForTimeout(50);
      same(T + 'choosing “a date I pick” is kept: nothing is chosen for the person again', await page.evaluate(() => { render(); return [S.cmp.ev, S.cmp.own]; }), [null, true]);
      await page.selectOption('#cmpev', 't1'); await page.waitForTimeout(50);
      // a condition, the next day
      await page.click('[data-act="cmpby"][data-v="cond"]');
      await page.selectOption('#cmpline', 'sleep'); await page.fill('#cmpcut', '6'); await page.dispatchEvent('#cmpcut', 'change');
      let g = await G();
      const shortK = [], longK = []; for (let i = N - 1; i >= 0; i--) (short(i) ? shortK : longK).push(key(i));
      same(T + 'next day: group A is the day after each short night, never a day after the last one', g[0].days, shortK.map(k => keyAdd(k, 1)).filter(k => k <= END));
      same(T + 'next day: group B is the day after each other night', g[1].days, longK.map(k => keyAdd(k, 1)).filter(k => k <= END));
      same(T + 'the instrument, the day after: 75% after a short night, 25% after another', await med('v3k'), [75, 25]);
      same(T + 'the split line is read on its own days: 5 h and 8 h', await med('sleep', true), [5, 8]);
      ok(T + 'it says so', (fr ? /la séparation, sur ses propres jours/ : /the split, on its own days/).test(await page.locator('#app').innerText()));
      // over time, for a condition: the last 28 days of its groups, or 90 (0.2.4); the numbers list one row per day shown
      const rows = () => page.evaluate(() => { const g = [...document.querySelectorAll('.grp')].find(x => /Over time|Dans le temps/.test(x.textContent)); const box = [...document.querySelectorAll('details.numsbox')].find(d => d.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_PRECEDING); return box.querySelectorAll('li').length; });
      same(T + 'a condition over time: the last 28 days by default', await rows(), 28);
      await page.click('[data-act="cmpot"][data-v="90"]');
      same(T + 'and up to 90 when asked: here every day its groups hold (29)', await rows(), 29);
      await page.click('[data-act="cmpot"][data-v="28"]');
      same(T + 'the groups are named by what defines them', g.slice(0, 2).map(x => x.name), fr ? ['Le lendemain : Sommeil sous 6 h', 'Le lendemain : Sommeil 6 h ou plus'] : ['The day after: Sleep under 6 h', 'The day after: Sleep 6 h or more']);
      // the same day
      await page.click('[data-act="cmplag"][data-v="0"]');
      // same day: a short night's own sitting follows a long night (25%); the other days are 11 at 25% and 9 at 75% (the day before day 29 isn't in the log), middle 25%
      same(T + 'same day: the instrument reads 25% in both groups', await med('v3k'), [25, 25]);
      same(T + 'same day: group A is the short nights themselves', (await G())[0].days, shortK);
      const dots = await page.evaluate(() => [...document.querySelectorAll('.trk')].find(t => /V3KTOR/.test(t.textContent)).querySelectorAll('circle').length);
      same(T + 'one dot per day with a sitting', dots, N);

      // a mark
      await page.click('[data-act="cmpby"][data-v="mark"]'); await page.selectOption('#cmpmark', 'crash');
      g = await G(); const crashK = []; for (let i = N - 1; i >= 0; i--) if (i % 5 === 0) crashK.push(key(i));
      same(T + 'a mark: days with a crash, and the other days', [g[0].days, g[1].days.length], [crashK, N - crashK.length]);
      ok(T + 'a mark line reads “x of n days”', (fr ? /6 jours sur 6/ : /6 of 6 days/).test(await page.evaluate(() => [...document.querySelectorAll('.trk')].find(t => /Crash/.test(t.textContent)).textContent)));

      // a change: before, during, after
      await page.click('[data-act="cmpby"][data-v="date"]'); await page.selectOption('#cmpev', 't1');
      g = await G();
      same(T + 'auto: five days before, the five days of the change, five after', g.slice(0, 3).map(x => x.days), [days('2026-11-26', '2026-11-30'), days('2026-12-01', '2026-12-05'), days('2026-12-06', '2026-12-10')]);
      same(T + 'named by their dates', g.slice(0, 3).map(x => x.name), fr ? ['Avant le 1 déc.', 'Du 1 déc. au 5 déc.', 'Après le 5 déc.'] : ['Before Dec 1', 'Dec 1 to Dec 5', 'After Dec 5']);
      // over time (0.2.1): the chosen lines overlapped, the three groups shaded day by day, not a tap target
      const ot = await page.evaluate(() => { const g = [...document.querySelectorAll('.grp')].find(x => /Over time|Dans le temps/.test(x.textContent));
        const svg = g && [...g.parentElement.querySelectorAll('svg')].find(s => s.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_PRECEDING);
        return svg ? { shade: svg.querySelectorAll('rect[opacity=".13"]').length, lines: svg.querySelectorAll('polyline').length, tap: svg.hasAttribute('data-act') } : null; });
      same(T + 'over time: 15 shaded days, one line each for the instrument, sleep and caffeine, no tap', ot, { shade: 15, lines: 3, tap: false });
      // where nothing was logged: the line goes dotted between the two real ends, and a group says how many of its days were logged
      same(T + 'a gap of two days gets one dotted bridge; no gap, none', await page.evaluate(() => { const Y = x => x; return [(bridges([1, null, null, 2], 4, Y, 'c').match(/stroke-dasharray/g) || []).length, bridges([1, 2, 3], 3, Y, 'c')]; }), [1, '']);
      // the chart's height (0.2.4): it grows to fit the biggest swing in the days shown, from 3 to 8 typical spreads; past 8, an open arrow
      const edge = await page.evaluate(() => { const ks = model().keys.slice(-10), d = model().days[ks[4]].patch, was = d.sleep, on = S.on, keep = usual; usual = () => ({ m: 8, sc: 1, n: 30 }); S.on = ['sleep'];
        const draw = x => { d.sleep = x; const box = document.createElement('div'); box.innerHTML = overlapSvg(ks); const svg = box.firstElementChild;
          return { off: svg.querySelectorAll('path.off').length, title: (svg.querySelector('path.off title') || {}).textContent || '', pinned: [...svg.querySelectorAll('circle')].filter(c => +c.getAttribute('cy') <= 0 || +c.getAttribute('cy') >= 220).length, clip: svg.querySelectorAll('g[clip-path]').length }; };
        const r = [draw(13), draw(30)]; d.sleep = was; S.on = on; usual = keep; return r; });
      same(T + '5 spreads away: the chart grows, the day stays on it as a dot, no arrow', [edge[0].off, edge[0].pinned], [0, 0]);
      same(T + '22 spreads away: one open arrow with its real value, no dot pinned to the edge, the line clipped', [edge[1].off, /30 h/.test(edge[1].title), edge[1].pinned, edge[1].clip], [1, true, 0, 1]);
      // the numbers under the chart (0.2.3): one row per day, newest first, with its group, the chosen lines in words
      const nums = await page.evaluate(() => { const g = [...document.querySelectorAll('.grp')].find(x => /Over time|Dans le temps/.test(x.textContent)); const box = [...document.querySelectorAll('details.numsbox')].find(d => d.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_PRECEDING);
        const li = [...box.querySelectorAll('li')].map(x => x.textContent); return [li.length, li[0], li[14]]; });
      ok(T + 'the numbers: 15 days, newest first, each with its group and its lines in words', nums[0] === 15 && (fr ? /10 déc.*Après le 5 déc.*Sommeil 5 h/ : /Dec 10.*After Dec 5.*Sleep 5 h/).test(nums[1]) && (fr ? /26 nov.*Avant le 1 déc/ : /Nov 26.*Before Dec 1/).test(nums[2]), JSON.stringify(nums));
      ok(T + 'a day with nothing logged says so in the numbers', await page.evaluate(() => { const box = document.createElement('div'); box.innerHTML = dayList(['2026-01-01'], [TR.sleep]); return /nothing logged|rien de noté/.test(box.textContent); }));
      ok(T + 'an open list stays open when the screen is drawn again', await page.evaluate(async () => { const d = document.querySelector('details.numsbox'); d.open = true; await new Promise(r => setTimeout(r, 30)); render(); return document.querySelector('details.numsbox').open; }));
      await page.evaluate(() => { UI.nums = false; render(); });
      same(T + 'a group with unlogged days says so', await page.evaluate(() => [logged({ days: ['2026-10-01', '2026-12-09', '2026-12-10'] }), logged({ days: ['2026-12-09', '2026-12-10'] })]), fr ? ['2 jours notés sur 3', '2 jours'] : ['logged 2 of 3 days', '2 days']);
      await page.click('[data-act="cmpspan"][data-v="7"]');
      same(T + '7 days on each side, as far as there are days', (await G()).slice(0, 3).map(x => x.days.length), [7, 5, 5]);
      await page.click('[data-act="cmpspan"][data-v="0"]');
      same(T + 'all: every day before', (await G())[0].days, days(key(N - 1), '2026-11-30'));
      await page.check('[data-act="cmpill"]');
      g = await G();
      same(T + 'illness days left out, and counted', [g[0].days.includes('2026-11-21'), g[3].left], [false, 3]);
      ok(T + 'the screen says how many', (fr ? /3 jours de maladie laissés de côté/ : /3 days during an illness left out/).test(await page.locator('#app').innerText()));
      ok(T + 'it fits 320 pixels', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      ok(T + 'nothing on the screen judges', !/better|worse|meilleur|pire|suspect|coincid|proof|preuve/i.test(await page.locator('#app').innerText()));

      // the bench
      const bench = page.locator('.card', { has: page.locator('h2', { hasText: fr ? 'L’établi' : 'The bench' }) });
      ok(T + 'the bench shows the change', (await bench.innerText()).includes('No coffee after noon'));
      await page.click('[data-act="testadd"]');
      ok(T + 'marking a change shows the safety facts', fr ? /allergologue/.test(await page.locator('#sheet').innerText()) && /sevrage/.test(await page.locator('#sheet').innerText()) : /allergist/.test(await page.locator('#sheet').innerText()) && /Withdrawal/.test(await page.locator('#sheet').innerText()));
      await page.click('#sheet [data-act="testsave"]');
      ok(T + 'a change needs a name', (fr ? /Donne un nom au changement/ : /Give the change a name/).test(await page.locator('#tmsg').innerText()));
      await page.fill('#tname', 'Gluten out'); await page.fill('#tfrom', '2026-12-08'); await page.click('#sheet [data-act="testsave"]');
      const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('v3k.patterns.v1')).events.find(e => e.note === 'Gluten out'));
      same(T + 'the change is kept, with no end yet', await st().then(e => [e.kind, e.from, e.to]), ['test', '2026-12-08', null]);
      const id = (await st()).id;
      await page.click(`[data-act="testend"][data-v="${id}"]`);
      same(T + '“It stopped today” sets its end', (await st()).to, '2026-12-10');
      await page.click(`[data-act="saw"][data-v="${id}"]`); await page.fill('#sawt', 'Less bloating, same sessions.'); await page.click('#sheet [data-act="sawsave"]');
      same(T + '“What I saw” is kept in the person’s words, dated', (await st()).saw, [{ d: '2026-12-10', t: 'Less bloating, same sessions.' }]);
      ok(T + 'and shown as written', (await bench.innerText()).includes('Less bloating, same sessions.'));
      await page.click(`[data-act="sawdel"][data-v="${id}:0"]`);
      same(T + 'and can be removed', (await st()).saw, []);
      await page.click(`[data-act="cmpopen"][data-v="t1"]`);
      same(T + '“Compare” opens before, during and after for that change', await page.evaluate(() => [S.mode, S.cmp.by, S.cmp.ev]), ['compare', 'date', 't1']);
      ok(T + 'a change is shaded on the lines', await page.evaluate(() => { S.mode = 'side'; render(); return document.querySelectorAll('.trk svg rect[fill="var(--blue)"]').length > 0; }));

      // example days
      await page.evaluate(() => { S.example = true; S.mode = 'compare'; invalidate(); render(); });
      ok(T + 'example days: the bench shows a change and what was seen, with no way to change them', /(Histamine out|Histamine retirée)/.test(await bench.innerText()) && await page.locator('[data-act="testadd"]').count() === 0);
      await page.click('[data-act="cmpopen"]');
      ok(T + 'example days: Compare draws before, during and after', (await page.evaluate(() => cmpGroups().G.length)) === 3);
      await page.evaluate(() => { S.example = false; invalidate(); render(); });

      const after = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('v3k.') && k !== 'v3k.patterns.v1').map(k => [k, localStorage.getItem(k)])));
      same(T + 'no tool’s key was changed', after, before);
      same(T + 'no script error', errors, []); await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `patterns compare: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
