// The V3KTOR instrument shows the share of yes answers where it used to show the composite VAD. In a real browser, English and
// French, with made-up sessions: every saved-session row, the by-mood panel and the after-session comparison equal a recount
// from the sessions' own yes and no counts; a session with no counts shows nothing instead of a made-up figure; the composite
// is still stored and still exported; no V/A/D figure is left on those screens; and a session's export prints the declared
// state without subtracting the composite from it.
//   node tests/v3ktor/yes.test.js      (needs Playwright with Chromium)
//   V3K_ROOT=<a V3KTOR checkout> node tests/v3ktor/yes.test.js      the same checks on the instrument's own repository
'use strict';
const path = require('path'), { chromium } = require('playwright'), { serve } = require('../lib/serve.js');
const OWN = process.env.V3K_ROOT, ROOT = OWN || path.join(__dirname, '..', '..');
const PAGES = OWN ? [['en', '/v3ktor_eng.html', 'tc_en_v3', 'Yes'], ['fr', '/v3ktor_fr.html', 'tc_fr_v3', 'Oui']] : [['en', '/v3ktor/app/', 'tc_en_v3', 'Yes'], ['fr', '/v3ktor/fr/app/', 'tc_fr_v3', 'Oui']];
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail !== undefined ? '\n     ' + String(detail).slice(0, 600) : '')); } };
const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want));

// Seven sessions. The composite is set far from the share of yes on purpose, so a screen still showing it would be caught.
const T0 = new Date(2026, 9, 1, 10, 0, 0).getTime(), DAY = 86400000;
const mk = (i, mood, pos, neg, vad) => ({ ts: T0 + i * DAY, mood, n: pos + neg, pos, neg, rt: 600 + i, cfl: 1, vad, mode: 'standard', complete: 1, posWords: [], negWords: [], cflWords: [], fastWords: [] });
const SESSIONS = [mk(0, 'calm', 48, 12, [11, 22, 33]), mk(1, 'calm', 42, 18, [12, 23, 34]), mk(2, 'calm', 36, 24, [13, 24, 35]),
  mk(3, 'tired', 30, 30, [14, 25, 36]), mk(4, 'tired', 18, 42, [15, 26, 37]), mk(5, 'sad', 45, 15, [16, 27, 38])];
const NO_COUNTS = { ts: T0 + 6 * DAY, mood: 'calm', n: 60, rt: 610, cfl: 0, vad: [17, 28, 39], mode: 'standard', complete: 1, posWords: [], negWords: [], cflWords: [], fastWords: [] };
const pct = s => Math.round(100 * s.pos / (s.pos + s.neg)), mean = a => a.reduce((t, x) => t + x, 0) / a.length;
const sd = a => { const m = mean(a); return Math.round(Math.sqrt(a.reduce((t, x) => t + (x - m) * (x - m), 0) / (a.length - 1))); };

(async () => {
  const srv = await serve(ROOT), browser = await chromium.launch();
  try {
    for (const [lang, at, LS, YES] of PAGES) {
      const T = `[${lang}] `, ctx = await browser.newContext({ viewport: { width: 320, height: 760 }, serviceWorkers: 'block' }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(srv.url + at, { waitUntil: 'load' }); await page.waitForTimeout(300);
      const all = SESSIONS.concat([NO_COUNTS]);
      const s = await page.evaluate(([LS, all]) => {
        localStorage.setItem(LS, JSON.stringify(all)); const ss = loadSessions();
        const rows = ss.map((x, i) => { const d = document.createElement('div'); d.innerHTML = buildRow(x, i); return d.querySelector('.hi-vad').textContent; });
        buildMoodSection(ss, null); const m = document.getElementById('racine-mood');
        const moodRows = [...m.querySelectorAll('.racine-mood-row')].map(r => [r.querySelector('.rm-mood').textContent, r.querySelector('.rm-n').textContent, r.querySelector('.rm-data').textContent]);
        _lastSessionData = ss[2]; buildSessionMoodCompare(); const c = document.getElementById('session-mood-compare');
        const card = [...c.querySelectorAll('.smc-cell')].map(e => e.textContent), cardShown = c.classList.contains('show');
        _lastSessionData = ss[5]; buildSessionMoodCompare(); const lone = c.classList.contains('show');       // 'sad' has no earlier session to compare with
        const csv = typeof _sessionsToCSV === 'function' ? _sessionsToCSV(ss) : null;
        let exp = ''; try { exp = buildExport(Object.assign({}, ss[0], { state: { v: 75, a: 25, d: 50, e: 75 } })); } catch (e) { exp = 'ERROR ' + e; }
        return { exp, rows, moodRows, moodText: m.textContent, card, cardShown, lone, kept: loadSessions().map(x => x.vad), yesNone: yesPct({ n: 5 }), yesZero: yesPct({ pos: 0, neg: 0 }), csv,
          wide: document.documentElement.scrollWidth > innerWidth };
      }, [LS, all]);
      same(T + 'each saved session shows its own share of yes, and one with no counts shows nothing', s.rows, SESSIONS.map(x => `${YES} ${pct(x)}%`).concat(['']));
      ok(T + 'no composite figure is left in the rows', !s.rows.some(t => /\b[VAD]\s?\d/.test(t)), s.rows.join(' | '));
      same(T + 'a session with no counts, or none answered, has no share', [s.yesNone, s.yesZero], [null, null]);
      const calm = [80, 70, 60], tired = [50, 30], everyone = SESSIONS.map(pct), base = Math.round(mean(everyone)), d = v => (v - base > 0 ? '+' : '') + (v - base === 0 ? '±0' : v - base);
      same(T + 'by mood: all sessions first, then each mood with its spread and its difference', s.moodRows.map(r => r[2]), [
        `${YES} ${base}%`, `${YES} ${Math.round(mean(calm))}% ±${sd(calm)} (${d(Math.round(mean(calm)))})`, `${YES} ${Math.round(mean(tired))}% ±${sd(tired)} (${d(Math.round(mean(tired)))})`, `${YES} 75% (${d(75)})`]);
      same(T + 'by mood: the counts are sessions that carry a share, and sessions in the mood', s.moodRows.map(r => r[1]), ['6×', '4×', '2×', '1×']);
      ok(T + 'by mood: no V, A or D figure, and the word composite is gone', !/\b[VAD] \d/.test(s.moodText) && !/composite/i.test(s.moodText), s.moodText);
      same(T + 'after a session: today against the average of the earlier sessions in that mood', [s.cardShown, s.card], [true, [`${YES} 60% (-15)`, `${YES} 75%`]]);
      ok(T + 'after a session: no card when the mood has fewer than two earlier sessions', s.lone === false);
      same(T + 'the composite is still stored with every session', s.kept, all.map(x => x.vad));
      if (s.csv) ok(T + 'the composite is still in the CSV export', /vad_v,vad_a,vad_d/.test(s.csv) && s.csv.includes(',11,22,33,'), s.csv.slice(0, 300));
      ok(T + 'a session’s export still prints the declared state', /V 75 · A 25 · D 50/.test(s.exp), s.exp.slice(0, 300));
      ok(T + 'and no longer subtracts the measured composite from it', !/STORY vs REFLEX \(|RÉCIT vs RÉFLEXE \(|minus measured|moins mesuré/.test(s.exp));
      ok(T + 'nothing spills past a 320-pixel screen', !s.wide);
      same(T + 'no script error', errors, []);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  await browser.close(); await srv.close();
  console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `v3ktor yes: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
})();
