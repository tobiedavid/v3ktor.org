// The Patch: sharing its day summary with the other v3ktor.org tools on the same phone is off until asked (1.3.0).
// A new phone starts off and writes nothing, neither the day summary nor the answers the needs are worked out from. A phone that
// already used The Patch keeps what it had. The menu opens a screen that says what it's for, what goes in and what stays, with
// the switch, a count and the summary itself. Turned on, the summary is rebuilt from every logged day in the last 90, each one
// carrying the hour the day starts. Turned off, it is removed and nothing else in the table is touched. A backup never turns it
// on or off. And Sollum, on the same phone, reads only what The Patch shares: with sharing off it finds nothing, even though
// The Patch's own storage is right there; with it on, it finds every day and the day-start hour.
//   node tests/patch/share.test.js      (needs Playwright with Chromium)
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..'), KEY = 'thepatch.v1', DAYS = 'v3k.days.v1', PROF = 'v3k.profile.v1';
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } }
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 300) + '\n     want ' + JSON.stringify(want).slice(0, 300));
const key = (t, back) => { const d = new Date(t - back * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
// a phone that has used The Patch: days rated over the last 120 days (sleep, drinks, energy), some of them more than 90 days back
function used(lang, extra) {
  const now = Date.now(), rate = {};
  for (const b of [2, 3, 5, 8, 13, 21, 34, 55, 89, 100, 120]) rate[key(now, b)] = { s: 5 + (b % 4), al: b % 3 ? '0' : 'low', e: String(1 + (b % 5)), fin: true, at: now - b * 864e5 };
  return Object.assign({ lang, ack: true, mode: 'home', tstep: 99, a: { safety: ['none'] }, crashes: [], tank: { p: { sex: 'm', age: 'a2', wt: '90', work: 'feet', life: ['none'] }, day: {}, log: {}, rate, roll: 4, view: 'today' } }, extra || {});
}
const within90 = st => Object.keys(st.tank.rate).filter(k => k >= key(Date.now(), 90)).sort();

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  const open = async (seed, lang, url) => { const ctx = await browser.newContext({ viewport: { width: 320, height: 760 }, locale: lang === 'fr' ? 'fr-CA' : 'en-CA', serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(seed => { if (!sessionStorage.getItem('seeded')) { for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, seed);
    await page.goto(srv.url + (url || '/patch/app/')); if (!url) await page.waitForSelector('#topbar'); return { ctx, page, errors }; };
  const get = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k);
  const patchDays = async page => { const T = await get(page, DAYS) || {}; return Object.keys(T).filter(k => T[k].patch).sort(); };
  try {
    for (const lang of ['en', 'fr']) { const fr = lang === 'fr', T = `[${lang}] `;
      // 1. a new phone: off, nothing written
      let { ctx, page, errors } = await open({ 'v3ktor-lang': lang }, lang);
      await page.evaluate(() => { S.tank = S.tank || { p: {}, day: {}, log: {}, rate: {}, roll: 4 }; S.tank.p = { sex: 'f', age: 'a2' }; save(); });
      same(T + 'a new phone starts off, and saving writes neither the day summary nor the answers', [await page.evaluate(() => [S.share, shareOn()]), await get(page, DAYS), await get(page, PROF)], [[false, false], null, null]);
      same(T + 'no script error (new phone)', errors, []); await ctx.close();

      // 2. a phone that already used The Patch keeps what it had
      ({ ctx, page, errors } = await open({ [KEY]: JSON.stringify(used(lang)), [DAYS]: JSON.stringify({ '2026-01-01': { other: { v: 1 } } }) }, lang));
      const st = await page.evaluate(() => JSON.parse(JSON.stringify(S)));
      same(T + 'a phone that already used The Patch stays on', st.share, true);
      same(T + 'its summary is rebuilt once: every day of the last 90, none older', await patchDays(page), within90(st));
      const T1 = await get(page, DAYS);
      same(T + 'every day carries the hour the day starts', within90(st).map(k => T1[k].patch.roll), within90(st).map(() => 4));
      same(T + 'another tool’s entry in the table is left alone', T1['2026-01-01'], { other: { v: 1 } });
      await ctx.close();
      ({ ctx, page, errors } = await open({ [KEY]: JSON.stringify(used(lang, { share: false })) }, lang));
      same(T + 'a phone that had turned it off stays off, and nothing is written', [await page.evaluate(() => S.share), await get(page, DAYS)], [false, null]);

      // 3. the screen, from the menu
      await page.click('#menuBtn'); await page.waitForSelector('#mnShare');
      same(T + 'the menu entry is named for what it does', (await page.locator('#mnShare').innerText()).trim(), fr ? 'Partager mes journées sur ce téléphone' : 'Share my days on this phone');
      await page.click('#mnShare'); await page.waitForSelector('#shareTog');
      const txt = await page.locator('#sheet').innerText();
      ok(T + 'the screen says what it is for, that later loses nothing, what goes in and what stays', fr
        ? /À quoi ça sert/.test(txt) && /ne fait rien perdre/.test(txt) && /Ce qui y va/.test(txt) && /Ce qui reste ici/.test(txt) && /L’heure où ta journée commence/.test(txt) && /Le partage est désactivé/.test(txt)
        : /What it’s for/.test(txt) && /loses nothing/.test(txt) && /What goes in/.test(txt) && /What stays here/.test(txt) && /The hour your day starts/.test(txt) && /Sharing is off/.test(txt), txt.slice(0, 500));
      ok(T + 'the screen fits a 320-pixel phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#sheet *')].every(e => e.getBoundingClientRect().right <= innerWidth + 1)));
      await page.evaluate(() => { S.tank.roll = 2; save(); });
      await page.click('#shareTog');
      const st2 = await page.evaluate(() => JSON.parse(JSON.stringify(S)));
      same(T + 'turned on: every logged day of the last 90 is shared at once', [st2.share, await patchDays(page)], [true, within90(st2)]);
      const T2 = await get(page, DAYS);
      same(T + 'each day: sleep, drinks and energy as logged, and the hour 2', within90(st2).map(k => [T2[k].patch.sleep, T2[k].patch.alcohol.level, T2[k].patch.energy, T2[k].patch.roll]), within90(st2).map(k => [st2.tank.rate[k].s, st2.tank.rate[k].al, +st2.tank.rate[k].e, 2]));
      same(T + 'the answers the needs are worked out from go out too', (await get(page, PROF) || {}).p, st2.tank.p);
      const stateLine = await page.locator('#shareState').innerText();
      ok(T + 'the line counts the days shared', new RegExp((fr ? 'Partagé en ce moment.*' : 'Shared now: ') + within90(st2).length + (fr ? ' journées' : ' days')).test(stateLine), stateLine);
      await page.click('#shareShow');
      same(T + 'Show exactly what is shared shows the stored summary as is', JSON.parse(await page.inputValue('#shareRaw')), Object.fromEntries(within90(st2).map(k => [k, T2[k].patch])));

      // 4. Sollum on the same phone reads only what is shared
      const sol = await ctx.newPage(); sol.on('pageerror', e => errors.push(e.message));
      await sol.goto(srv.url + '/sollum/app/'); await sol.waitForFunction(() => typeof patchData === 'function');
      same(T + 'Sollum, with sharing on: every shared day, and the day-start hour from the summary', await sol.evaluate(() => { store.connect.patch = true; patchCache = null; const d = patchData(); return [Object.keys(d.days).length, d.roll, patchLiveCount()]; }), [within90(st2).length, 2, within90(st2).length]);
      await page.click('#shareTog');
      same(T + 'turned off: the day summary is removed, The Patch’s own data stays, the raw view closes', [await patchDays(page), !!(await get(page, KEY)), await page.locator('#shareRaw').count(), await page.evaluate(() => S.share)], [[], true, 0, false]);
      same(T + 'Sollum, with sharing off: nothing, although The Patch’s own storage is on this phone', await sol.evaluate(() => { patchCache = null; return [patchData(), patchLiveCount()]; }), [null, null]);
      const none = await sol.evaluate(() => { act('go', 'settings'); return document.getElementById('app').innerText; });
      ok(T + 'Sollum says where to turn it on', fr ? /active « Partager mes journées sur ce téléphone » dans le menu de La Patch|dans La Patch, active « Partager mes journées sur ce téléphone »/.test(none) : /in The Patch, turn on “Share my days on this phone”/.test(none), none.slice(0, 600));
      await sol.close();
      // the V3KTOR instrument on the same phone: the day-start hour from the summary only, never from The Patch's own storage
      const v3k = await ctx.newPage(); v3k.on('pageerror', e => errors.push(e.message));
      await v3k.goto(srv.url + (fr ? '/v3ktor/fr/app/' : '/v3ktor/app/')); await v3k.waitForFunction(() => typeof _bodyRoll === 'function');
      same(T + 'the instrument, with sharing off: The Patch’s own hour (2) is not read, the default 4 is used', await v3k.evaluate(() => { _bodyRollV = null; return [JSON.parse(localStorage.getItem('thepatch.v1')).tank.roll, _bodyRoll()]; }), [2, 4]);
      await page.click('#shareTog');
      same(T + 'the instrument, with sharing on: the hour from the summary', await v3k.evaluate(() => { _bodyRollV = null; return _bodyRoll(); }), 2);
      await page.click('#shareTog'); await v3k.close();

      // 5. a backup never turns it on or off
      const backup = st => JSON.stringify({ app: 'the-patch', saved: '2026-12-01T00:00:00Z', state: st });
      const restore = async st => { await page.evaluate(t => parseBackup(t), backup(st)); await page.click('#doRestore'); await page.waitForTimeout(100); };
      await restore(used(lang, { share: true }));
      same(T + 'restoring a backup that says on keeps this phone off', [await page.evaluate(() => S.share), await patchDays(page)], [false, []]);
      await page.evaluate(() => { openShare(null); }); await page.click('#shareTog');
      await restore(used(lang, { share: false }));
      same(T + 'restoring a backup that says off keeps this phone on, and the summary follows the restored days', [await page.evaluate(() => S.share), (await patchDays(page)).length], [true, within90(used(lang)).length]);

      // 6. erasing everything removes it
      await page.evaluate(() => eraseAll());
      same(T + 'erasing everything removes the day summary and turns sharing off', [await patchDays(page), await page.evaluate(() => shareOn())], [[], false]);
      same(T + 'no script error', errors, []); await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `patch share: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
