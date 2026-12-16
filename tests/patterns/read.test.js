// Patterns, first version (0.1.0): it reads what the five tools share on the phone, and changes none of it.
// Made-up summaries for all five tools are put in the browser's storage, in the exact shapes the tools write (their READMEs),
// and the page is checked against a count made here:
//   what it can see (days per tool), the day rule (The Patch's day-start hour), both language copies merged,
//   each line's values (sittings under 10 words left out, sittings of a day added together), the usual (the median),
//   side by side (a strip for every line with data and none without), the overlap (three lines at most, flip, mixing up the body
//   lines' days leaves the mind lines where they are), zoom and the arrows, a tap opening a day, the day's hours,
//   dated events (kept, removed, a "to" before "from" refused), the empty phone, example days (labelled, written nowhere),
//   a tool sharing while the page is open, both languages, 320 pixels, and that no tool's key is ever written.
//   node tests/patterns/read.test.js      (needs Playwright with Chromium)
'use strict';
const { ZONE } = require('../lib/zone.js');
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } }
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 400) + '\n     want ' + JSON.stringify(want).slice(0, 400));

// the compound names are the Threshold Log's own
{ const src = fs.readFileSync(path.join(ROOT, 'tools/threshold/src/app_a.js'), 'utf8'), i = src.indexOf('const BARN={'); let j = i + 11, d = 0;
  for (; j < src.length; j++) { if (src[j] === '{') d++; if (src[j] === '}') { d--; if (!d) break; } }
  const BARN = eval('(' + src.slice(i + 11, j + 1) + ')'), app = fs.readFileSync(path.join(ROOT, 'patterns/app/index.html'), 'utf8');
  const CN = JSON.parse(/const CNAME=(\{.*?\});/.exec(app)[1]);
  same('the compound names and units are the Threshold Log’s, every one', CN, BARN); }

// made-up days, ending 2026-12-10, in the test zone; The Patch's day starts at 5 a.m.
const ROLL = 5, END = '2026-12-10', NOW = new Date('2026-12-10T20:00:00-07:00').getTime();
const keyAdd = (k, n) => { const [y, m, d] = k.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); };
const at = (k, h) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, h + 7)).getTime(); };   // local hour h in UTC-7
function seed() {
  const patch = {}, gutEn = {}, gutFr = {}, thr = {}, v3en = [], v3fr = [], sol = [], inc = [];
  for (let i = 0; i < 40; i++) { const k = keyAdd(END, -i);
    if (i % 5 !== 4) patch[k] = { patch: { v: 1, day: k, roll: ROLL, sleep: 6 + (i % 3), energy: 1 + (i % 5), caffeine: { mg: 100 + 10 * i, servings: 1, last: at(k, 14), late: false }, sugar: { servings: i % 4 }, meals: { count: 3, last: at(k, 19), complete: true, kcal: 2000 + i }, alcohol: { drinks: i % 6 === 0 ? 3 : 0, level: null, late: null }, crash: i % 9 === 0, load: ['light', 'usual', 'heavy'][i % 3], finished: true } };
    if (i % 9 === 0 && patch[k]) patch[k].patch.crashAt = [at(k, 15)];
    if (i < 30) gutEn[k] = { v: i % 7 === 0 ? 'bad' : 'calm', st: [[3, false, at(k, 8)]], sym: [], nostool: false, test: null };
    if (i % 2 === 0 && i < 20) thr[k] = { meals: [at(k, 9)], fx: i % 4 === 0 ? [['head', 'phys', at(k, 16)], ['anx', 'psy', at(k, 17)]] : [], am: { hist: 10 + i, caf: 100 + 10 * i }, none: false, closed: true, noNum: 0 };
    if (i < 25) (i % 2 ? v3fr : v3en).push({ t: at(k, 21), n: 40, yes: 10 + (i % 10), no: 30 - (i % 10), expect: { n: 40, yes: 0, known: 30, exp: 14 } });
    if (i < 25 && i % 3 !== 2) sol.push({ t: at(k, 8), date: k, pull: { n: 10, p: i % 10 }, habit: null }); }
  // a second sitting on the last day; a sitting with 6 words (left out); a sitting at 3 a.m. on Dec 9 (belongs to Dec 8 with a 5 a.m. day)
  v3en.push({ t: at(END, 22), n: 20, yes: 15, no: 5, expect: { n: 20, exp: 8 } }, { t: at(END, 23), n: 6, yes: 6, no: 0 }, { t: at('2026-12-09', 3), n: 40, yes: 30, no: 10 });
  inc.push({ date: '2026-12-08', start: '21:30', end: '23:00', cost: null, t: at('2026-12-08', 23) });
  // the French copy of the Food Trial Log holds two days, one also in the English copy; the French copy is newer, so it wins that day
  gutFr[keyAdd(END, -1)] = { v: 'bad', st: [], sym: [[['cramp'], at(keyAdd(END, -1), 13)]], nostool: true, test: null };
  gutFr[keyAdd(END, -35)] = { v: 'calm', st: [], sym: [], nostool: true, test: null };
  return {
    'v3k.days.v1': JSON.stringify(Object.assign(patch, { '2026-01-01': { other: { v: 1 } } })),
    'v3k.slot.gut.v1': JSON.stringify({ v: 1, app: 'food-trial-log', lang: 'en', t: NOW - 5000, roll: 4, days: gutEn }),
    'v3k.slot.gut.fr.v1': JSON.stringify({ v: 1, app: 'food-trial-log', lang: 'fr', t: NOW - 1000, roll: 4, days: gutFr }),
    'v3k.slot.threshold.v1': JSON.stringify({ v: 1, app: 'threshold-log', t: NOW, roll: 4, days: thr }),
    'v3k.slot.v3ktor.v1': JSON.stringify({ v: 1, app: 'v3ktor', lang: 'en', t: NOW, sessions: v3en }),
    'v3k.slot.v3ktor.fr.v1': JSON.stringify({ v: 1, app: 'v3ktor', lang: 'fr', t: NOW, sessions: v3fr }),
    'v3k.slot.sollum.v1': JSON.stringify({ v: 1, app: 'sollum', t: NOW, roll: 0, sessions: sol, incidents: inc }) };
}
const SEED = seed();

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const lang of ['en', 'fr']) { const fr = lang === 'fr', T = `[${lang}] `;
      const ctx = await browser.newContext({ viewport: { width: 320, height: 760 }, locale: fr ? 'fr-CA' : 'en-CA', timezoneId: ZONE, serviceWorkers: 'block' });
      const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
      await page.clock.setFixedTime(NOW);

      // the empty phone
      await page.addInitScript(l => { if (!sessionStorage.getItem('s')) { localStorage.setItem('v3ktor-lang', l); sessionStorage.setItem('s', '1'); } }, lang);
      await page.goto(srv.url + '/patterns/app/'); await page.waitForSelector('h1');
      let txt = await page.locator('#app').innerText();
      ok(T + 'an empty phone: it says nothing is shared and where to turn each tool on', (fr ? /Rien de partagé sur ce téléphone/ : /Nothing shared on this phone yet/).test(txt) && (fr ? /PARTAGER MES SESSIONS SUR CE TÉLÉPHONE/ : /SHARE MY SESSIONS ON THIS PHONE/).test(txt), txt.slice(0, 400));
      await page.click('[data-act="example"]');
      txt = await page.locator('#app').innerText();
      ok(T + 'example days are labelled as made up', (fr ? /Des jours d’exemple\. Inventés, pas les tiens\./ : /Example days\. Made up, not yours\./).test(txt));
      same(T + 'example days are written into no tool', await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('v3k.') && k !== 'v3k.patterns.v1')), []);
      ok(T + 'example days draw a picture', await page.locator('.trk svg').count() > 5);
      await page.click('.band [data-act="example"]');

      // the tools share; the page is reopened
      await page.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, SEED);
      const before = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('v3k.') && k !== 'v3k.patterns.v1').map(k => [k, localStorage.getItem(k)])));
      await page.reload(); await page.waitForSelector('h1');
      same(T + 'the day rule: The Patch’s day-start hour', await page.evaluate(() => model().roll), ROLL);
      const cov = await page.evaluate(() => [...document.querySelectorAll('.cov .n')].map(e => e.textContent));
      // the last 28 days, Nov 13 to Dec 10: The Patch skips every 5th day (i%5==4, five of them): 23; the gut: 28; the Threshold Log: even days under 20: 10;
      // V3KTOR: 25 days, plus Dec 8 from the 3 a.m. sitting (already in); Sollum: sessions on i%3!=2 under 25 (17), plus the incident day Dec 8 (i=2, no session): 18
      same(T + 'what it can see, per tool, in the last 28 days', cov, fr ? ['25 des 28 derniers jours', '18 des 28 derniers jours', '23 des 28 derniers jours', '28 des 28 derniers jours', '10 des 28 derniers jours'] : ['25 of the last 28 days', '18 of the last 28 days', '23 of the last 28 days', '28 of the last 28 days', '10 of the last 28 days']);

      const vals = (id, n) => page.evaluate(([id, n]) => { S.zoom = n; UI.end = null; return values(TR[id], windowKeys()); }, [id, n]);
      // V3KTOR on Dec 10: 10 yes of 40, plus a second sitting 15 of 20, the 6-word sitting left out: 25 of 60
      const v3 = await vals('v3k', 7);
      same(T + 'the sittings of a day added together, a sitting under 10 words left out', Math.round(v3[6] * 100) / 100, Math.round(25 / 60 * 10000) / 100);
      // Dec 8 (i=2): its own sitting at 21:00 (12 of 40) and the 3 a.m. Dec 9 sitting (30 of 40) belong together
      same(T + 'a 3 a.m. sitting belongs to the day before, with a 5 a.m. day', Math.round(v3[4] * 100) / 100, Math.round(42 / 80 * 10000) / 100);
      same(T + 'Dec 9 has its own sitting only', Math.round(v3[5] * 100) / 100, Math.round(11 / 40 * 10000) / 100);
      same(T + 'both language copies of the instrument are read', (await vals('v3k', 28)).filter(v => v != null).length, 25);
      same(T + 'the Food Trial Log: the newer copy wins a day both hold, and both copies’ days are read', await page.evaluate(() => [model().days['2026-12-09'].gut.v, !!model().days['2026-11-05'].gut]), ['bad', true]);
      const sleep = await vals('sleep', 7), want = []; for (let i = 6; i >= 0; i--) want.push(i % 5 === 4 ? null : 6 + (i % 3));
      same(T + 'sleep, day by day, with the gaps', sleep, want);
      same(T + 'how heavy the day was, as 0, 1, 2', await vals('load', 7), [0, 2, 1, 0, 2, 1, 0].map((v, j) => (6 - j) % 5 === 4 ? null : v));
      same(T + 'the Threshold Log’s effects, by group', [await vals('thrphys', 7), await vals('thrpsy', 7)], [[null, 1, null, null, null, null, 1].map((v, j) => { const i = 6 - j; return i % 2 ? null : (i % 4 === 0 ? 1 : 0); }), [null, 1, null, null, null, null, 1].map((v, j) => { const i = 6 - j; return i % 2 ? null : (i % 4 === 0 ? 1 : 0); })]);
      same(T + 'a compound, by its estimated amount', await vals('c:hist', 7), [6, 5, 4, 3, 2, 1, 0].map(i => i % 2 ? null : 10 + i));
      const allSleep = []; for (let i = 0; i < 40; i++) if (i % 5 !== 4) allSleep.push(6 + (i % 3)); allSleep.sort((a, b) => a - b);
      same(T + 'the usual is the median of every day held', await page.evaluate(() => usual(TR.sleep).m), allSleep[allSleep.length >> 1]);

      // side by side
      await page.evaluate(() => { S.zoom = 28; S.mode = 'side'; UI.end = null; render(); });
      const names = await page.locator('.trk .lab b').allInnerTexts();
      ok(T + 'side by side: a strip for each line with data', ['V3KTOR', 'Sollum', fr ? 'Sommeil' : 'Sleep', fr ? 'Caféine' : 'Caffeine', fr ? 'Crashs' : 'Crashes', 'Food Trial Log'].every(n => names.some(x => x.includes(n))), names.join(' | '));
      ok(T + 'and none for a line with no data (no energy? there is; no compound outside the Threshold Log’s two)', !names.some(x => /Sodium/.test(x)));
      ok(T + 'it fits 320 pixels', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

      // the overlap
      await page.click('[data-act="mode"][data-v="overlap"]');
      same(T + 'three lines on by default', await page.evaluate(() => S.on), ['v3k', 'sleep', 'caf']);
      await page.click('[data-act="line"][data-v="energy"]');
      ok(T + 'a fourth line is refused with a reason', (fr ? /Jusqu’à 3 lignes à la fois/ : /Up to 3 lines at a time/).test(await page.locator('.msg').innerText()) && !(await page.evaluate(() => S.on.includes('energy'))));
      await page.click('[data-act="line"][data-v="caf"]'); await page.click('[data-act="line"][data-v="energy"]');
      same(T + 'a line off, another on', await page.evaluate(() => S.on), ['v3k', 'sleep', 'energy']);
      await page.click('[data-act="flip"][data-v="sleep"]');
      ok(T + 'a flipped line says so, and the choice is kept', (fr ? /inversée : en haut veut dire moins/ : /flipped: up means less/).test(await page.locator('.leg').innerText()) && await page.evaluate(() => JSON.parse(localStorage.getItem('v3k.patterns.v1')).flip.sleep === true));
      const lines = () => page.evaluate(() => [...document.querySelectorAll('svg polyline')].map(p => p.getAttribute('stroke') + '|' + p.getAttribute('points')));
      const l0 = await lines(); await page.click('[data-act="shuffle"]'); const l1 = await lines();
      const by = (ls, c) => ls.filter(x => x.startsWith(c)).join();
      ok(T + 'mixing up the body lines’ days leaves the mind line where it is, and moves the others', by(l0, '#24527a') === by(l1, '#24527a') && by(l0, '#14202b') !== by(l1, '#14202b'));
      ok(T + 'the mixing-up text describes, it doesn’t judge', !/coinciden|proves|in nothing|from nothing/i.test(await page.locator('#app').innerText()));
      await page.click('[data-act="shuffle"]');

      // zoom, the arrows, a tap on a day
      for (const z of [90, 7]) { await page.click(`[data-act="zoom"][data-v="${z}"]`); same(T + `zoom ${z}: that many days`, await page.evaluate(() => windowKeys().length), z); }
      ok(T + 'at the last day, “later” is off', await page.locator('[data-act="pan"][data-v="1"]').isDisabled());
      await page.click('[data-act="pan"][data-v="-1"]');
      same(T + '“earlier” moves the window by half', await page.evaluate(() => windowKeys().slice(-1)[0]), '2026-12-06');
      await page.click('[data-act="pan"][data-v="1"]');
      await page.click('[data-act="mode"][data-v="side"]');
      const box = await page.locator('.trk svg').first().boundingBox();
      await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2);
      same(T + 'a tap on a day opens that day', await page.evaluate(() => [S.zoom, windowKeys()]), [1, [END]]);
      const hours = await page.locator('.hours').innerText();
      ok(T + 'the day’s hours: the stool, the effects, the meal, both sittings', [/(Stool, type 3|Selle, type 3)/, fr ? /Session V3KTOR : oui à 10 mots sur 40/ : /V3KTOR session: yes to 10 of 40 words/, fr ? /Session V3KTOR : oui à 15 mots sur 20/ : /V3KTOR session: yes to 15 of 20 words/, fr ? /Dernier repas/ : /Last meal/, fr ? /Effet physique/ : /Physical effect/].every(r => r.test(hours)), hours);
      await page.click('[data-act="pan"][data-v="-1"]'); await page.click('[data-act="pan"][data-v="-1"]');
      ok(T + 'Dec 8: the incident and the 3 a.m. sitting are in its hours', (fr ? /Incident Sollum → 23:00/ : /Sollum incident → 23:00/).test(await page.locator('.hours').innerText()) && (fr ? /oui à 30 mots sur 40/ : /yes to 30 of 40 words/).test(await page.locator('.hours').innerText()));
      ok(T + 'the day view fits 320 pixels', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

      // dated events
      await page.click('[data-act="zoom"][data-v="28"]');
      await page.click('[data-act="evadd"]');
      await page.click('#sheet [data-act="evkind"][data-v="med"]');
      await page.fill('#evfrom', '2026-12-05'); await page.fill('#evto', '2026-12-01'); await page.click('#sheet [data-act="evsave"]');
      ok(T + 'a “to” before “from” is refused', (fr ? /« au » ne peut pas être avant « du »/ : /“to” can’t be before “from”/).test(await page.locator('#evmsg').innerText()));
      await page.fill('#evto', ''); await page.fill('#evnote', 'Magnesium'); await page.click('#sheet [data-act="evsave"]');
      same(T + 'an event is kept, on this phone', await page.evaluate(() => JSON.parse(localStorage.getItem('v3k.patterns.v1')).events.map(e => [e.kind, e.from, e.to, e.note])), [['med', '2026-12-05', null, 'Magnesium']]);
      ok(T + 'it shows on the picture', await page.locator('.trk svg line[stroke="var(--brass)"]').count() > 0);
      await page.click('[data-act="evdel"]');
      same(T + 'and can be removed', await page.evaluate(() => JSON.parse(localStorage.getItem('v3k.patterns.v1')).events), []);

      // a tool sharing while the page is open
      const other = await ctx.newPage(); await other.goto(srv.url + '/patterns/app/'); await other.evaluate(() => localStorage.removeItem('v3k.slot.threshold.v1')); await other.close();
      await page.waitForFunction(() => document.querySelectorAll('.cov .n')[4] && /not shared|pas partagé/.test(document.querySelectorAll('.cov .n')[4].textContent));
      ok(T + 'a tool that stops sharing disappears while the page is open', true);
      await page.evaluate(s => localStorage.setItem('v3k.slot.threshold.v1', s), SEED['v3k.slot.threshold.v1']);

      // it never writes a tool's key
      const after = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('v3k.') && k !== 'v3k.patterns.v1').map(k => [k, localStorage.getItem(k)])));
      same(T + 'no tool’s key was changed', after, before);
      ok(T + 'it says it doesn’t say what caused what', (fr ? /Il ne dit pas ce qui a causé quoi/ : /It doesn’t say what caused what/).test(await page.locator('#app').innerText()));
      same(T + 'no script error', errors, []); await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `patterns read: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
