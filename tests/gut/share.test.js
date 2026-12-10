// Food Trial Log: the days it shares with the other v3ktor.org tools on the same phone (1.6.0), in the English and the French copy.
// Off until the person turns it on. Turned on from the menu, each copy writes its own key and no other; every day in it is recounted
// here from the saved entries: each stool's type and urgency, each symptom, the time when the person gave one, the "No stool" taps,
// the verdict of the day (a warning sign makes a day neither calm nor bad), and the day of a test. Food names and keys, the lists,
// and what a warning sign was stay out. Turning it off, or erasing everything, removes the key. A backup never switches it on.
//   node tests/gut/share.test.js      (needs Playwright with Chromium)
'use strict';
const { ZONE } = require('../lib/zone.js');
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const ROOT = path.join(__dirname, '..', '..'), FIX = path.join(__dirname, '..', 'fixtures'), H = 36e5;
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } }
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 300) + '\n     want ' + JSON.stringify(want).slice(0, 300));

// the verdict, written again from the app's rule: a bad day has a mushy or watery stool or a gut symptom; a warning sign (black, pale,
// dark or heavy blood) makes it neither; a finished day with something reported and nothing bad is calm; a finished day with nothing is missing
function recount(st, today) { const days = {}, from = (() => { const [y, m, d] = today.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d - 179)); return t.toISOString().slice(0, 10); })();
  for (const k of [...new Set(st.ev.map(e => e.d))].filter(k => k >= from && k <= today).sort()) { const E = st.ev.filter(e => e.d === k), S = E.filter(e => e.k === 'st'), Y = E.filter(e => e.k === 'sym');
    const gutSym = Y.some(e => (e.ks || []).some(x => x !== 'crash')), logged = S.length > 0 || gutSym || E.some(e => e.k === 'none'), bad = S.some(e => e.sh >= 3) || gutSym, alarm = S.some(e => (e.al || []).length > 0 || (e.bl || 0) >= 3), fin = k < today;
    const t = (st.tests || []).find(x => x.d1 <= k && (!x.end || k <= x.end)), dd = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
    days[k] = { v: alarm ? 'warning' : bad ? 'bad' : !fin ? 'open' : (logged ? 'calm' : 'missing'), st: S.map(e => [e.sh, !!e.urg, e.nt ? null : e.t]), sym: Y.map(e => [(e.ks || []).slice(), e.nt ? null : e.t]), nostool: E.some(e => e.k === 'none'), test: t ? dd(t.d1, k) + 1 : null }; }
  return days; }

(async () => {
  const srv = await serve(ROOT), base = srv.url, browser = await chromium.launch();
  try {
    for (const [file, url, lang] of [['gut-after-two-trials.json', '/gut/app/', 'en'], ['gut-fr-day-9.json', '/gut/fr/app/', 'fr']]) {
      const fx = JSON.parse(fs.readFileSync(path.join(FIX, file), 'utf8')), st = fx.state, T = `[${lang}] `, SLOT = fx.key.replace('v3k.gut', 'v3k.slot.gut');
      const last = st.ev.reduce((m, e) => Math.max(m, e.t), 0), stDays = st.ev.filter(e => e.k === 'st').map(e => e.d);
      // two kinds of entry the saved examples lack: a "No stool" tap on a day with no stool, and a stool with a warning sign
      const allDays = [...new Set(st.ev.map(e => e.d))].sort(), noStool = allDays.find(k => !stDays.includes(k)) || allDays[1], warnDay = allDays[allDays.length - 3];
      st.ev.push({ id: 'zz-none', k: 'none', t: Date.parse(noStool + 'T18:00:00Z'), at: last, d: noStool });
      st.ev.push({ id: 'zz-warn', k: 'st', t: Date.parse(warnDay + 'T20:00:00Z'), at: last, d: warnDay, sh: 2, urg: false, al: ['black'], bl: 0 });
      st.ev.sort((a, b) => a.t - b.t);
      const ctx = await browser.newContext({ viewport: { width: 320, height: 720 }, locale: lang === 'fr' ? 'fr-CA' : 'en-CA', timezoneId: ZONE, reducedMotion: 'reduce', serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message)); await page.clock.setFixedTime(last + 2 * H);
      await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); localStorage.setItem('v3k.slot.threshold.v1', '{"v":1}'); sessionStorage.setItem('seeded', '1'); } }, [fx.key, JSON.stringify(st)]);
      await page.goto(base + url); await page.waitForSelector('#topbar');
      const store = () => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
      const slot = async () => { const s = (await store())[SLOT]; return s ? JSON.parse(s) : null; };

      await page.evaluate(() => save());
      ok(T + 'off until asked: no summary is written', (await slot()) === null && (await page.evaluate(() => S.share)) === false);
      await page.click('[data-act=menu]'); await page.click('[data-act=share]');
      const txt = await page.locator('#sheet').innerText();
      ok(T + 'the screen says what it is for, what goes in, what stays, and that turning it on later loses nothing',
        lang === 'fr' ? /À quoi ça sert/.test(txt) && /Ce qui y va/.test(txt) && /Ce qui reste ici/.test(txt) && /ne fait rien perdre/.test(txt) && /désactivé/.test(txt)
                      : /What it’s for/.test(txt) && /What goes in/.test(txt) && /What stays here/.test(txt) && /loses nothing/.test(txt) && /Sharing is off/.test(txt), txt);
      ok(T + 'the screen fits a 320-pixel phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.click('[data-act=sharetoggle]');
      const s = await slot(), saved = await page.evaluate(() => JSON.parse(JSON.stringify(S)));
      ok(T + 'turned on: the summary is written to this copy’s own key', !!s && saved.share === true);
      same(T + 'its header', [s.v, s.app, s.lang, s.roll, s.route, typeof s.t, typeof s.tz], [1, 'food-trial-log', lang, saved.roll, saved.route, 'number', 'number']);
      same(T + 'no other tool’s key was touched', (await store())['v3k.slot.threshold.v1'], '{"v":1}');
      const today = await page.evaluate(() => today()), want = recount(saved, today);
      same(T + `every day equals a recount (${Object.keys(want).length} days)`, s.days, want);
      const V = Object.values(s.days), kinds = new Set(V.map(d => d.v));
      ok(T + 'the example covers calm, bad and warning days, a “No stool” tap, an untimed entry and a test day (for the test itself)',
        kinds.has('calm') && kinds.has('bad') && kinds.has('warning') && V.some(d => d.nostool) && V.some(d => d.st.some(x => x[2] === null) || d.sym.some(x => x[1] === null)) && (lang === 'fr' || V.some(d => d.test)), [...kinds]);
      { const t2 = await page.locator('#sheet').innerText(), n = V.length, m = V.reduce((a, d) => a + d.st.length, 0);
        ok(T + 'once on, the screen counts what is shared now', t2.includes(lang === 'fr' ? n + ' jours, ' + m + ' selles' : n + ' days, ' + m + ' stools'), t2.slice(-200));
        await page.click('[data-act=shareshow]'); same(T + '“Show exactly what is shared” shows the summary itself', JSON.parse(await page.locator('#sheet textarea.out').inputValue()), s); }

      const raw = (await store())[SLOT], names = [...new Set(saved.ev.filter(e => e.k === 'food').map(e => e.key))];
      const fnames = await page.evaluate(ks => ks.map(k => food(k).n).filter(n => n && n.length > 3), names);
      ok(T + 'no food name is in it', fnames.length > 0 && !fnames.some(n => raw.includes(n)), fnames.find(n => raw.includes(n)));
      ok(T + 'no food key, list, answer about the person, or what a warning sign was', !/"f\d+"|"L\||"base0"|"cuts"|"p":|"black"|"blood"|"pale"|"al":|"bl":/.test(raw));

      const backup = await page.evaluate(() => JSON.stringify({ app: 'food-trial-log', ver: VER, saved: new Date().toISOString(), state: S }));
      await page.click('[data-act=sharetoggle]');
      ok(T + 'turned off: the key is removed', (await slot()) === null && (await page.evaluate(() => S.share)) === false);
      await page.evaluate(b => { closeSheet(); parseBackup(b); }, backup); await page.click('[data-act=dorestore]');
      ok(T + 'a backup made with sharing on does not switch it on', (await page.evaluate(() => S.share)) === false && (await slot()) === null);
      await page.evaluate(() => { S.share = true; save(); }); ok(T + '(sharing back on for the next check)', (await slot()) !== null);
      await page.evaluate(() => eraseAll()); ok(T + 'erasing everything removes the summary too', (await slot()) === null);
      same(T + 'no script error', errors, []);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `gut share: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
