// The V3KTOR instrument on v3ktor.org (v3ktor/, built by tools/v3ktor/sync.js from tobiedavid/V3KTOR): it is safe beside the other
// tools — its offline cache clears only its own names, it only ever touches storage keys that start with tc_ — every file it asks
// for is here, it says which V3KTOR commit it was built from, and the look changes made for this site are in it.
//   node tests/v3ktor/copy.test.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), V = path.join(ROOT, 'v3ktor');
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail ? '\n     ' + String(detail).slice(0, 400) : '')); } };

const src = JSON.parse(fs.readFileSync(path.join(V, 'source.json'), 'utf8'));
ok('it names the V3KTOR commit it was built from', /^[0-9a-f]{40}$/.test(src.commit) && src.repository === 'https://github.com/tobiedavid/V3KTOR', JSON.stringify(src));

for (const [lang, dir, cache] of [['en', 'app', 'instrument'], ['fr', 'fr/app', 'instrumentfr']]) {
  const T = `[${lang}] `, html = fs.readFileSync(path.join(V, dir, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(V, dir, 'sw.js'), 'utf8');
  const man = JSON.parse(fs.readFileSync(path.join(V, dir, 'manifest.webmanifest'), 'utf8'));
  // safe beside the other tools
  ok(T + 'its offline cache is named ' + cache + '-…', new RegExp(`const CACHE='${cache}-[^']+-[0-9a-f]{8}';`).test(sw));
  ok(T + 'when it updates, it clears only its own old caches, never another tool’s', sw.includes(`ks.filter(k=>k.startsWith('${cache}-')&&k!==CACHE)`) && !/filter\(\s*\(?k\)?\s*=>\s*k\s*!==\s*CACHE/.test(sw));
  ok(T + 'it never clears the whole browser storage', !/localStorage\.clear\(/.test(html));
  const loops = (html.match(/for \(let i = 0; i < localStorage\.length; i\+\+\)/g) || []).length, guarded = (html.match(/k && k\.startsWith\('tc_'\)/g) || []).length;
  ok(T + 'every pass over the browser storage keeps to its own tc_ keys', loops >= 2 && guarded === loops, `${loops} passes, ${guarded} keep to tc_`);
  // (SK names the settings key in one place and a colour in another: only key-shaped values are keys)
  const keys = [...html.matchAll(/\b(?:LS_KEY|SK|WN_KEY|BRIEFING_KEY)\s*=\s*'([a-z0-9_]+)'/g)].map(m => m[1]).concat([...html.matchAll(/localStorage\.(?:get|set|remove)Item\('([^']+)'/g)].map(m => m[1]));
  ok(T + 'every storage key it names starts with tc_', keys.length >= 6 && keys.every(k => k.startsWith('tc_')), keys.join(' '));
  // its files
  const asks = [...html.matchAll(/url\('(\/v3ktor\/[^']+)'\)|href="(\/v3ktor\/[^"]+)"/g)].map(m => m[1] || m[2]).concat(man.icons.map(i => i.src));
  ok(T + 'it asks for its fonts and icons in /v3ktor/, and they are all here', asks.length >= 12 && asks.every(a => fs.existsSync(path.join(ROOT, a))), asks.filter(a => !fs.existsSync(path.join(ROOT, a))).join(' '));
  ok(T + 'nothing left at v3ktor.app’s root paths', !/['"(]\/fonts\//.test(html) && !/href="\.\/icon-/.test(html) && !/manifest-(en|fr)\.webmanifest/.test(html));
  const shell = JSON.parse((/const SHELL=(\[[^\]]*\]);/.exec(sw) || [, '[]'])[1]);
  ok(T + 'its offline copy holds files that exist', shell.length > 10 && shell.filter(s => s.startsWith('/')).every(s => fs.existsSync(path.join(ROOT, s))), shell.filter(s => s.startsWith('/') && !fs.existsSync(path.join(ROOT, s))).join(' '));
  ok(T + 'its manifest installs it at its own address', man.id === `/v3ktor/${dir}/` && man.start_url === './' && man.scope === './');
  // where it came from, and the version its offline cache is named after
  const head = /tobiedavid\/V3KTOR ([0-9a-f]{7}) .*VER='([^']+)'/.exec(html);
  ok(T + 'its first lines say it is built from that commit, and give its version', !!head && head[1] === src.commit.slice(0, 7) && head[2].endsWith('+' + head[1]), head && head[0]);
  // the look made for this site
  ok(T + 'no “//” before the tagline or the pause title', !/>\/\/ /.test(html));
  ok(T + 'one plain line on the first screen says what it is', html.includes(lang === 'fr' ? 'V3KTOR · un test de temps de réaction sur des mots chargés d’émotion' : 'V3KTOR · a reaction-time test on emotional words'));
  ok(T + 'no letter spacing wider than 5px, and no 9px text', !/letter-spacing:\s*(?:[6-9]|\d{2,})(?:\.\d+)?px/.test(html) && !/font-size:\s*9(?:\.5)?px/.test(html));
  ok(T + 'no faint white or gold text', !/[^-]color:\s*rgba\(255,255,255,0?\.(?:[0-5]\d?|6[0-3])\)/.test(html) && !/[^-]color:\s*rgba\(212,160,23,0?\.(?:[0-7]\d?|8[01])\)/.test(html));
  ok(T + 'it says its typefaces come from this site, not from v3ktor.app', !/(served from|servies par) v3ktor\.app/.test(html));
}
console.log(`v3ktor copy: ${fail ? fail + ' FAILED, ' : 'all '}${pass}${fail ? ' passed' : ' checks passed'}`);
process.exit(fail ? 1 : 0);
