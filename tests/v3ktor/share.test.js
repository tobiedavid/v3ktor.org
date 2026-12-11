// The V3KTOR instrument's shared sessions (1.3), English and French, in a real browser, with made-up sessions drawn from the pool.
// Off until asked: nothing is written. Turned on in settings, the instrument writes its own key; every session in it is recounted
// here from the saved sessions, looking only at earlier sessions for "usual" and "expect", with a misread answer left out.
// The summary holds no text but a handful of fixed codes: no word, no answer to a word, no note. Clusters appear only behind the
// second switch. A JSON backup restores settings but never switches sharing on or off; clearing the history, or switching local
// storage off, updates or removes the summary.
//   node tests/v3ktor/share.test.js      (needs Playwright with Chromium)
//   V3K_ROOT=<a V3KTOR checkout> node tests/v3ktor/share.test.js      the same checks on the instrument's own repository
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const OWN = process.env.V3K_ROOT, ROOT = OWN || path.join(__dirname, '..', '..');
const PAGES = OWN ? [['en', '/v3ktor_eng.html', 'tc_en_v3'], ['fr', '/v3ktor_fr.html', 'tc_fr_v3']] : [['en', '/v3ktor/app/', 'tc_en_v3'], ['fr', '/v3ktor/fr/app/', 'tc_fr_v3']];
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } };
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got).slice(0, 300) + '\n     want ' + JSON.stringify(want).slice(0, 300));
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const DAY = 864e5, NOW = new Date(2026, 10, 30, 18, 0, 0).getTime(), NOTE = 'my private note about Paul';

// the recount, from the definitions in the instrument's comment, on plain data
function recount(sessions, misread, withCl, clusterOf) {
  const all = sessions.slice().sort((a, b) => a.ts - b.ts), from = NOW - 180 * DAY, out = [], tally = {}; let ty = 0, tn = 0;
  for (const s of all) { const mr = new Set(misread[s.ts] || []), resp = s.resp;
    if (s.ts >= from) { const o = { t: s.ts, n: s.n, yes: s.pos, no: s.neg, cfl: s.cfl, load: s.offAtStart === 1 ? 1 : s.offAtStart === 0 ? 0 : null, decl: s.offDecl || null, mood: s.mood || null, state: s.state ? { v: s.state.v, a: s.state.a, d: s.state.d, e: s.state.e } : null, ev: (s.events || []).filter(x => ['good', 'hard', 'revision', 'sleep'].includes(x)), complete: s.complete === 0 ? 0 : 1, mode: s.mode === 'pressure' ? 'pressure' : 'standard', med: null, usual: null, expect: null };
      const rts = resp.map(r => r[2]).sort((a, b) => a - b); o.med = rts[Math.floor(rts.length / 2)];
      const base = (ty + tn) ? ty / (ty + tn) : null; let held = 0, hn = 0, exp = 0, known = 0, cnt = 0, wy = 0; const cl = {};
      for (const r of resp) { if (mr.has(r[0])) continue; cnt++; if (r[1]) wy++; const t = tally[r[0]];
        if (t && t.n) { known++; exp += t.y / t.n; if (t.n >= 2 && t.y * 2 !== t.n) { hn++; if (r[1] === (t.y * 2 > t.n ? 1 : 0)) held++; } } else if (base != null) exp += base;
        if (withCl) { const c = clusterOf[r[0]]; const b = cl[c] || (cl[c] = [0, 0]); b[0]++; if (r[1]) b[1]++; } }
      o.usual = hn ? { n: hn, held } : null; o.expect = { n: cnt, yes: wy, known, exp: (cnt && base != null && known * 2 >= cnt) ? Math.round(exp * 10) / 10 : null };
      if (withCl) o.cl = cl; out.push(o); }
    for (const r of resp) { if (mr.has(r[0])) continue; const t = tally[r[0]] || (tally[r[0]] = { n: 0, y: 0 }); t.n++; if (r[1]) { t.y++; ty++; } else tn++; } }
  return out; }

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const [lang, at, LS] of PAGES) {
      const T = `[${lang}] `, SLOT = 'v3k.slot.v3ktor' + (lang === 'fr' ? '.fr' : '') + '.v1';
      const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message)); await page.clock.setFixedTime(NOW);
      await page.goto(srv.url + at, { waitUntil: 'load' }); await page.waitForTimeout(300);
      const pool = await page.evaluate(() => POOL.map(p => [p[0], p[4]])), clusterOf = Object.fromEntries(pool), words = pool.map(p => p[0]);
      // 24 sessions over 200 days (the first few fall outside the 180-day window), 40 words each, drawn from 60 pool words so words repeat
      const u = rng(lang === 'fr' ? 7 : 3), bag = words.slice(0, 60), sessions = [];
      for (let i = 0; i < 24; i++) { const ts = NOW - (200 - i * 8.5) * DAY, resp = [];
        const pick = i === 15 ? words.slice(60, 90).concat(bag.slice(0, 10)) : bag.slice().sort(() => u() - 0.5).slice(0, 40); /* session 15: mostly words never met, so its expected yes stays empty */ for (const w of pick) resp.push([w, u() < 0.62 ? 1 : 0, 450 + Math.floor(u() * 600), 0]);
        const pos = resp.filter(r => r[1]).length; sessions.push({ ts, mood: ['calm', 'tired', 'neutral'][i % 3], state: { v: 50, a: 25 * (i % 3), d: 50, e: 75 }, note: i === 20 ? NOTE : null, events: i % 5 === 0 ? ['hard', 'sleep'] : null,
          offAtStart: i % 4 === 0 ? 1 : i % 4 === 1 ? 0 : null, offDecl: i % 4 === 0 ? 'below' : null, n: 40, pos, neg: 40 - pos, rt: 700, cfl: i % 3, vad: [60, 50, 55], mode: i === 9 ? 'pressure' : 'standard', complete: i === 10 ? 0 : 1, rec: 6, resp }); }
      const misread = { [sessions[22].ts]: [sessions[22].resp[0][0]] }, wn = { [sessions[22].resp[0][0]]: { misread: [sessions[22].ts] } };
      await page.evaluate(([LS, ss, wn]) => { localStorage.setItem(LS, JSON.stringify(ss.slice().reverse())); localStorage.setItem(WN_KEY, JSON.stringify(wn)); }, [LS, sessions, wn]);
      await page.reload(); await page.waitForTimeout(400);
      const store = () => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
      const slot = async () => { const s = (await store())[SLOT]; return s ? JSON.parse(s) : null; };

      ok(T + 'off until asked: no summary is written', (await slot()) === null);
      await page.evaluate(() => openSettings());
      ok(T + 'the cluster switch does nothing while sharing is off', await page.evaluate(() => { toggleShareCl(); return CFG.shareCl !== true && document.getElementById('sharecl-toggle').disabled; }));
      await page.click('#share-toggle');
      const s = await slot();
      ok(T + 'turned on: the summary is written to the instrument’s own key', !!s && await page.evaluate(() => CFG.share === true) && await page.getAttribute('#share-toggle', 'aria-pressed') === 'true');
      same(T + 'its header', [s.v, s.app, s.lang, s.clusters, typeof s.t, typeof s.tz], [1, 'v3ktor', lang, false, 'number', 'number']);
      const want = recount(sessions, misread, false, clusterOf);
      same(T + `every session equals a recount (${want.length} of ${sessions.length} in the last 180 days)`, s.sessions, want);
      ok(T + 'the made-up sessions exercise the window, the history rule and the misread answer', want.length < sessions.length && want.some(o => o.expect.exp === null) && want.some(o => o.expect.exp !== null) && want.some(o => o.expect.n === 39), want.map(o => o.expect.n));

      // no text but fixed codes
      const strings = []; (function walk(x, k) { if (typeof x === 'string') strings.push([k, x]); else if (x && typeof x === 'object') for (const kk of Object.keys(x)) walk(x[kk], kk); })(s, '');
      const allowed = { app: ['v3ktor'], lang: ['en', 'fr'], ver: null, mood: ['calm', 'tired', 'neutral'], decl: ['above', 'below', 'apart'], mode: ['standard', 'pressure'] };
      const bad = strings.filter(([k, v]) => !(k in allowed || /^\d+$/.test(k)) || (allowed[k] && !allowed[k].includes(v)) || (/^\d+$/.test(k) && !['good', 'hard', 'revision', 'sleep'].includes(v)));
      same(T + 'no text in it but fixed codes: no word, no answer to a word, no note', bad, []);
      const raw = (await store())[SLOT]; ok(T + 'the note is not in it, nor any word shown', !raw.includes('Paul') && !sessions.some(x => x.resp.some(r => raw.includes('"' + r[0] + '"'))));

      // the status line and the raw view
      const st = await page.textContent('#share-status'); ok(T + 'the settings say how many sessions are shared', st.includes(String(want.length)), st);
      await page.click('#share-show'); same(T + '“Show what is shared” shows the summary itself', JSON.parse(await page.textContent('#share-raw')), s);

      // the second switch: clusters, counts only
      await page.click('#sharecl-toggle'); const c = await slot(), wantC = recount(sessions, misread, true, clusterOf);
      same(T + 'with clusters on, each session carries counts per cluster, recounted', c.sessions.map(o => o.cl), wantC.map(o => o.cl));
      ok(T + 'cluster keys are cluster codes only', c.clusters === true && c.sessions.every(o => Object.keys(o.cl).every(k => Object.values(clusterOf).includes(k))));

      // a new session is in the summary at once
      await page.evaluate(() => saveSession(Object.assign({}, loadSessions()[0], { ts: Date.now() - 60e3 })));
      ok(T + 'a new session is in the summary as soon as it is saved', (await slot()).sessions.length === want.length + 1);

      // a JSON backup never switches sharing on, or off
      const backupOn = await page.evaluate(() => JSON.stringify({ app: 'V3KTOR', schema: 2, keys: _v3ktorCollectKeys() }));
      const importJSON = async json => { await page.setInputFiles('#import-file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(json) }); await page.waitForTimeout(1500); await page.waitForLoadState('load'); await page.waitForTimeout(400); };
      await page.evaluate(() => { CFG.share = false; CFG.shareCl = false; saveCFG(); shareSessions(); });
      await importJSON(backupOn);
      ok(T + 'a backup made with sharing on does not switch it on here', await page.evaluate(() => CFG.share !== true) && (await slot()) === null);
      await page.evaluate(() => { CFG.share = true; saveCFG(); shareSessions(); });
      const backupOff = await page.evaluate(() => { const k = _v3ktorCollectKeys(); const so = JSON.parse(k.tc_settings_v3); so.share = false; k.tc_settings_v3 = JSON.stringify(so); return JSON.stringify({ app: 'V3KTOR', schema: 2, keys: k }); });
      await importJSON(backupOff);
      ok(T + 'nor does a backup made with sharing off switch it off', await page.evaluate(() => CFG.share === true) && (await slot()) !== null);

      // clearing the history, and local storage off
      await page.evaluate(() => { window.v3kConfirm = async () => true; }); await page.evaluate(() => clearSaved()); await page.waitForTimeout(200);
      same(T + 'clearing the history leaves an empty summary', (await slot()).sessions, []);
      await page.evaluate(() => togglePrivacy());
      ok(T + 'switching local storage off removes the summary', (await slot()) === null);
      ok(T + 'nothing spills past a 360-pixel screen with the raw view open', await page.evaluate(() => { openSettings(); _shareRaw = true; _shareSettingsUI(); return document.documentElement.scrollWidth <= innerWidth + 1; }));
      same(T + 'no script error', errors, []);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `v3ktor share: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
