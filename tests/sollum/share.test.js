// Sollum: the summary it shares with the other v3ktor.org tools on the same phone (0.8.0).
// Off until the person turns it on: nothing is written. Real sessions are played through the app's own code, on made-up days,
// with incidents reported through its own form. The summary is then recounted here from the saved sessions, field by field,
// with code that shares nothing with the app's. Then the hard limit: nothing in it says what the habit is (no goal, no watch
// word, no message, no contact, no cost counted in drinks or cigarettes). Also: the 180-day window; a changed watch word starts a
// new "gen"; the old field earlier versions wrote into the day table is cleared and The Patch's days are left alone; a session no
// longer writes into that table; a backup neither carries the choice nor changes it; off and erase remove the summary;
// local storage failing breaks nothing; 320 pixels.
//   node tests/sollum/share.test.js      (needs Playwright with Chromium)
'use strict';
const { ZONE } = require('../lib/zone.js');
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..'), KEY = 'sollum.v1', SLOT = 'v3k.slot.sollum.v1', DAYS = 'v3k.days.v1';
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 700) : '')); } }
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 320) + '\n     want ' + JSON.stringify(want).slice(0, 320));
const NOON = (y, m, d) => new Date(Date.UTC(y, m - 1, d, 18, 0, 0)).getTime();   // noon or so in the test zone, never near midnight
const ymd = t => { const d = new Date(t); const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n, 12).getTime()); };
const avg = v => v.reduce((a, b) => a + b, 0) / v.length;

// the recount: from the saved store and the word list, what the summary must hold
function recount(st, pool, now) {
  const from = addDays(ymd(now), -179), WATCH = 'watch', r2 = x => Math.round(x * 100) / 100;
  const all = st.sessions.slice().sort((a, b) => a.t_start - b.t_start);
  const gens = []; for (const s of all) if (s.watchKey && gens.indexOf(s.watchKey) < 0) gens.push(s.watchKey);
  const slipDates = new Set(st.slips.map(x => x.date));
  const sessions = all.filter(s => s.date >= from).map(s => {
    const n = Object.keys(s.rank).length, levels = {};
    for (const lv of ['body', 'safety', 'belong', 'esteem', 'growth']) {
      const h = pool.filter(w => w.level === lv && w.side === 'h' && s.rank[w.id] != null).map(w => s.rank[w.id]);
      const p = pool.filter(w => w.level === lv && w.side === 'p' && s.rank[w.id] != null).map(w => s.rank[w.id]);
      if (h.length && p.length) levels[lv] = r2(avg(p) - avg(h));
    }
    const duels = {}; for (const d of s.duels) duels[d.key] = d.pull ? 'p' : 'h';
    return { date: s.date, n, pull: { n: s.duels.length, p: s.duels.filter(d => d.pull).length }, duels,
      habit: s.goals.length ? s.goals.some(d => d.pull) : null,
      watch: s.rank[WATCH] != null ? { rank: s.rank[WATCH], of: n, gen: gens.indexOf(s.watchKey) } : null,
      levels, chips: Object.fromEntries(Object.entries(s.chips || {}).filter(([k]) => k !== 'wt')), slip: slipDates.has(s.date), rt: Math.round(s.rt_median), repeats: s.repeats, agreed: s.agreed };
  });
  const incidents = st.slips.filter(x => x.date >= from).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.t - b.t)
    .map(x => ({ date: x.date, start: x.start, end: x.end, cost: x.cost && (x.cost.unit === 'money' || x.cost.unit === 'hours') ? x.cost : null }));
  return { sessions, incidents };
}

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const [lang, goal, other] of [['en', 'alcohol', 'gambling'], ['fr', 'gambling', 'nicotine']]) {
      const T = `[${lang}] `;
      const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 320, height: 720 }, timezoneId: ZONE, locale: lang === 'fr' ? 'fr-CA' : 'en-CA' });
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      // an earlier Sollum left its field in the day table; The Patch has a day there too
      await page.addInitScript(([l, d]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('v3ktor-lang', l);
        localStorage.setItem(d, JSON.stringify({ '2026-05-01': { patch: { v: 1, sl: 7 }, sollum: { v: '0.7.0', order: ['x'] } }, '2026-05-02': { sollum: { v: '0.7.0' } } }));
        sessionStorage.setItem('seeded', '1'); } }, [lang, DAYS]);
      await page.clock.setFixedTime(NOON(2026, 6, 1));
      await page.goto(srv.url + '/sollum/app/'); await page.waitForFunction(() => typeof shareWrite === 'function' && Array.isArray(POOL) && POOL.length > 10);
      const ls = k => page.evaluate(k => localStorage.getItem(k), k);
      const slot = async () => { const s = await ls(SLOT); return s ? JSON.parse(s) : null; };
      await page.waitForFunction(d => !/sollum/.test(localStorage.getItem(d) || ''), DAYS);
      same(T + 'what earlier versions left in the day table is cleared, and The Patch’s day stays', JSON.parse(await ls(DAYS)), { '2026-05-01': { patch: { v: 1, sl: 7 } } });

      // set up, with a habit, a watch word, a message and a contact
      await page.evaluate(([g]) => { store.setup = { done: true, goals: [g], other: '', watch: { en: 'ZWATCHONE', fr: 'ZWATCHONE' }, note: 'PRIVATE-NOTE', contact: { name: 'CONTACTNAME', phone: '555-0100' } }; PAUSE_MS = 0; save(); }, [goal]);
      ok(T + 'off until asked: nothing is written', (await slot()) === null && (await page.evaluate(() => store.share)) === false);

      // play sessions through the app's own code: one 200 days back, then eight recent days; the watch word changes on day 5
      const play = (chips, pullHabit) => page.evaluate(([chips, pullHabit]) => {
        startSession(); let g = 0;
        while (view === 'pair' && g++ < 3000) { const p = S.current; S.tShown = performance.now() - 400;
          choose(p.isGoal ? p.goal.key + (pullHabit ? '|p' : '|h') : (Math.random() < 0.5 ? p.leftId : p.rightId)); }
        if (view !== 'chips') return 'stuck in ' + view;
        finalize(chips); return view; }, [chips, pullHabit]);
      const days = [[2025, 11, 10], [2026, 5, 20], [2026, 5, 21], [2026, 5, 22], [2026, 5, 23], [2026, 5, 24], [2026, 5, 26], [2026, 5, 28], [2026, 5, 30]];
      const heavy = { sl: 's', caf: '3', al: '3', fd: 'j', wt: '3' }, calm = { sl: 'm', caf: '1', al: '0', fd: 'u', wt: '0' };
      let views = [];
      for (let i = 0; i < days.length; i++) {
        await page.clock.setFixedTime(NOON(...days[i]));
        if (i === 5) await page.evaluate(() => { store.setup.watch = { en: 'ZWATCHTWO', fr: 'ZWATCHTWO' }; save(); });
        views.push(await play(i % 3 === 2 ? heavy : calm, i % 2 === 1));
      }
      same(T + 'nine sessions played to the end', views, Array(9).fill('result'));
      ok(T + 'still off: playing sessions writes nothing', (await slot()) === null);
      ok(T + 'a session no longer writes into the day table', !/sollum/.test(await ls(DAYS) || ''));

      // incidents through the app's own form: in dollars, in drinks (left out), in hours, and one 200 days back
      const report = (date, start, end, n, unit) => page.evaluate(([date, start, end, n, unit]) => { act('go', 'slip'); Object.assign(ui.slip, { date, start, end, n, unit }); act('slipSave'); }, [date, start, end, n, unit]);
      await page.clock.setFixedTime(NOON(2026, 6, 1));
      await report('2026-05-22', '21:00', '23:30', 40, 'money'); await report('2026-05-23', '20:00', null, 6, lang === 'fr' ? 'cigs' : 'drinks');
      await report('2026-05-30', '22:15', '01:00', 3, 'hours'); await report('2025-11-10', '19:00', '20:00', 25, 'money');

      // turn it on from Settings
      await page.evaluate(() => act('go', 'settings'));
      const txt = await page.locator('#app').innerText();
      ok(T + 'Settings says what it is for, what goes in, what never does, and that later loses nothing', lang === 'fr'
        ? /À quoi ça sert/.test(txt) && /Ce qui y va/.test(txt) && /Ce qui n’y va jamais/.test(txt) && /ne fait rien perdre/.test(txt) && /Le partage est désactivé/.test(txt)
        : /What it’s for/.test(txt) && /What goes in/.test(txt) && /What never goes in/.test(txt) && /loses nothing/.test(txt) && /Sharing is off/.test(txt), txt.slice(0, 400));
      await page.click('[data-act=togShare]');
      const s = await slot();
      ok(T + 'turned on: the summary is written, and the switch says so', !!s && await page.locator('[data-act=togShare]').getAttribute('aria-pressed') === 'true');
      ok(T + 'the line under the switch counts what is shared', new RegExp(lang === 'fr' ? 'Partagé en ce moment.*8 sessions, 3 incidents' : 'Shared now: 8 sessions, 3 incidents').test(await page.locator('#shareState').innerText()), await page.locator('#shareState').innerText());
      same(T + 'the envelope', [s.v, s.app, s.lang, s.ver, typeof s.t, typeof s.tz, s.roll], [1, 'sollum', lang, '0.8.0', 'number', 'number', 0]);

      // the recount
      const st = await page.evaluate(() => JSON.parse(JSON.stringify(store))), pool = await page.evaluate(() => POOL.map(w => ({ id: w.id, level: w.level, side: w.side })));
      const R = recount(st, pool, NOON(2026, 6, 1));
      same(T + 'the 180 days: the old session and the old incident are left out', [s.sessions.length, s.incidents.length, s.sessions.some(x => x.date < '2026-01-01'), s.incidents.some(x => x.date < '2026-01-01')], [8, 3, false, false]);
      same(T + 'each session’s day', s.sessions.map(x => x.date), R.sessions.map(x => x.date));
      same(T + 'words in the order', s.sessions.map(x => x.words), R.sessions.map(x => x.n));
      same(T + 'duels that went to the pull side, recounted', s.sessions.map(x => x.pull), R.sessions.map(x => x.pull));
      same(T + 'each duel, recounted', s.sessions.map(x => x.duels), R.sessions.map(x => x.duels));
      ok(T + 'some duels went each way (the test has something to count)', s.sessions.some(x => x.pull.p > 0) && s.sessions.some(x => x.pull.p < x.pull.n));
      same(T + 'the habit duels, as one yes or no that follows the taps (pulled on every other day)', s.sessions.map(x => x.habit), [true, false, true, false, true, false, true, false]);
      same(T + 'the habit duels, recounted', s.sessions.map(x => x.habit), R.sessions.map(x => x.habit));
      ok(T + 'nothing that differs by habit: no “what you watch, today” answer, no habit-duel count', s.sessions.every(x => !('wt' in x.chips) && !x.links.includes('wt') && typeof x.habit === 'boolean'));
      same(T + 'the watch word’s place in the order, recounted', s.sessions.map(x => x.watch), R.sessions.map(x => x.watch));
      same(T + 'a changed watch word starts a new gen', s.sessions.map(x => x.watch && x.watch.gen), [0, 0, 0, 0, 1, 1, 1, 1]);
      same(T + 'the five levels, recounted', s.sessions.map(x => x.levels), R.sessions.map(x => x.levels));
      const sorted = o => Object.keys(o).sort().map(k => [k, o[k]]);
      same(T + 'the day’s answers', s.sessions.map(x => sorted(x.chips)), R.sessions.map(x => sorted(x.chips)));
      same(T + 'incident days flagged on their sessions', s.sessions.map(x => x.slip), R.sessions.map(x => x.slip));
      same(T + 'median tap time and repeats', s.sessions.map(x => [x.rt, x.repeats, x.agreed]), R.sessions.map(x => [x.rt, x.repeats, x.agreed]));
      same(T + 'incidents: day, hours, and a cost only in dollars or hours', s.incidents.map(x => [x.date, x.start, x.end, x.cost]), R.incidents.map(x => [x.date, x.start, x.end, x.cost]));
      same(T + 'the cost in drinks or cigarettes is left out', s.incidents.map(x => x.cost && x.cost.unit), ['money', null, 'hours']);
      ok(T + 'the readings are counts, and tipped is levels only', s.sessions.every(x => [x.hes, x.flips, x.moved, x.normal].every(Number.isInteger) && typeof x.fog === 'boolean' && typeof x.ordinary === 'boolean' && x.tipped.every(l => ['body', 'safety', 'belong', 'esteem', 'growth'].includes(l))));
      ok(T + 'the readings the app showed for each session are the ones shared', JSON.stringify(s.sessions.map(x => [x.hes, x.flips, x.tipped])) === JSON.stringify(st.sessions.filter(x => x.date >= '2026-01-01').sort((a, b) => a.t_start - b.t_start).map(x => [(x.hes || []).length, (x.flips || []).length, x.tipped || []])));

      // the hard limit: nothing says what the habit is
      const raw = await ls(SLOT), G = await page.evaluate(() => GOALS.map(g => [g.id, g.en, g.fr, g.watch[0], g.watch[1]].concat(g.duels.flat())));
      const banned = ['ZWATCHONE', 'ZWATCHTWO', 'PRIVATE-NOTE', 'CONTACTNAME', '555-0100', 'drinks', 'cigs', '"goal', 'watchKey', 'note', 'contact'];
      // a habit's words, except those that are also a word everyone sees in the shared list (Sleep) or the dollar unit (Money)
      const shared = new Set(pool.map(w => w.id.toLowerCase()).concat(['money', 'hours']));
      for (const g of G) for (const w of g) if (w && w !== 'other' && w.length > 2 && !shared.has(w.toLowerCase())) banned.push(w);
      const hits = banned.filter(b => raw.toLowerCase().includes(b.toLowerCase()));
      same(T + 'nothing in the summary names a habit, a watch word, the message or the contact', hits, []);
      const keys = new Set(); (function walk(o) { if (o && typeof o === 'object') for (const k in o) { if (!Array.isArray(o)) keys.add(k); walk(o[k]); } })(s);
      const dk = new Set(s.sessions.flatMap(x => Object.keys(x.duels)));
      ok(T + 'every key is a fixed name or a word pair from the shared list', [...keys].every(k => dk.has(k) || /^[a-z]+$/.test(k) || /^\d{4}-\d\d-\d\d$/.test(k)), [...keys].join(' '));
      ok(T + 'every duel key is a pair from the shared word list, none a habit duel', [...dk].every(k => k.split('|').every(id => pool.some(w => w.id === id))));

      // show exactly what is shared
      await page.click('[data-act=shareShow]');
      same(T + 'Show exactly what is shared shows the stored summary as is', JSON.parse(await page.inputValue('#shareRaw')), JSON.parse(await ls(SLOT)));
      ok(T + 'the screen fits a 320-pixel phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

      // a new session while on: the summary follows
      await page.clock.setFixedTime(NOON(2026, 6, 2)); await play(calm, false);
      same(T + 'a new session while on is in the summary at once', (await slot()).sessions.length, 9);

      // backups
      same(T + 'a backup does not carry the choice', await page.evaluate(() => 'share' in JSON.parse(exportJSON())), false);
      const restore = obj => page.evaluate(async o => { handleRestore(new File([JSON.stringify(o)], 'b.json', { type: 'application/json' })); for (let i = 0; i < 50 && !/restor|restaur/i.test(ui.msg || ''); i++) await new Promise(r => setTimeout(r, 20)); return ui.msg; }, obj);
      const backup = JSON.parse(await page.evaluate(() => exportJSON()));
      backup.sessions = backup.sessions.slice(0, 4); backup.share = false;
      await restore(backup);
      same(T + 'restoring a backup that says off keeps this phone on, and the summary follows the restored sessions', [await page.evaluate(() => store.share), (await slot()).sessions.length], [true, 3]);
      await page.evaluate(() => act('go', 'settings')); await page.click('[data-act=togShare]');
      same(T + 'turned off: the summary is removed and the raw view closes', [await ls(SLOT), await page.locator('#shareRaw').count(), await page.evaluate(() => store.share)], [null, 0, false]);
      backup.share = true; await restore(backup);
      same(T + 'restoring a backup that says on keeps this phone off', [await page.evaluate(() => store.share), await ls(SLOT)], [false, null]);

      // erase everything
      await page.evaluate(() => act('go', 'settings')); await page.click('[data-act=togShare]');
      ok(T + 'on again: the summary is back, rebuilt', !!(await slot()));
      await page.evaluate(() => { act('reset'); act('reset'); });
      same(T + 'erasing everything removes the summary and leaves The Patch’s day', [await ls(SLOT), JSON.parse(await ls(DAYS))], [null, { '2026-05-01': { patch: { v: 1, sl: 7 } } }]);

      // local storage failing
      const thrown = await page.evaluate(() => { store.share = true; const o = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('full'); }; let e = null; try { save(); shareWrite(); } catch (x) { e = x.message; } Storage.prototype.setItem = o; return e; });
      same(T + 'local storage failing breaks nothing', thrown, null);

      // no fingerprint: one session played for each habit, every answer the app asks given, and an incident in dollars;
      // the summaries must have the same shape (same keys, same types, same day answers), whatever the habit
      const shapes = await page.evaluate(() => {
        const shape = o => Array.isArray(o) ? 'array' : o && typeof o === 'object' ? '{' + Object.keys(o).sort().map(k => k + ':' + shape(o[k])).join(',') + '}' : typeof o;
        const out = {};
        for (const G of GOALS) {
          store.setup = { done: true, goals: [G.id], other: '', watch: { en: 'W', fr: 'W' }, note: '', contact: null }; store.sessions = []; store.slips = []; store.share = true;
          startSession(); let g = 0;
          while (view === 'pair' && g++ < 3000) { const p = S.current; S.tShown = performance.now() - 400; choose(p.isGoal ? p.goal.key + '|p' : p.leftId); }
          const ch = {}; visibleChips(null).forEach(c => { ch[c.id] = c.heavy; }); finalize(ch);
          store.slips.push({ id: 'x', date: store.sessions[0].date, goal: G.id, start: '20:00', end: null, cost: { n: 5, unit: 'money' }, t: Date.now() }); save();
          const s = JSON.parse(localStorage.getItem('v3k.slot.sollum.v1'));
          out[G.id] = shape(s.sessions[0]).replace(/duels:\{[^}]*\}/, 'duels:{…}') + ' | ' + shape(s.incidents) + ' | ' + Object.keys(s.sessions[0].chips).sort().join(',') + ' | ' + typeof s.sessions[0].habit;
        }
        return out;
      });
      const shapeSet = [...new Set(Object.entries(shapes).filter(([g]) => g !== 'other').map(([, v]) => v))];
      ok(T + 'every habit gives a summary of the same shape: nothing in it points to which one', shapeSet.length === 1, JSON.stringify(shapes, null, 1));
      ok(T + '“Something else” differs only in having no habit duel, which names nothing', shapes.other === shapeSet[0].replace('habit:boolean', 'habit:object').replace(/\| boolean$/, '| object'), shapes.other + '\n     vs ' + shapeSet[0]);

      same(T + 'no page errors', errors, []);
      await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `sollum share: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
