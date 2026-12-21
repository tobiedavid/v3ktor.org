// The V3KTOR instrument on v3ktor.org: a copy of the app from its own repository (tobiedavid/V3KTOR, once served at v3ktor.app),
// so it sits on the same site as the other tools. Since December 2026 v3ktor.app only redirects here; this copy is rebuilt from that repository, never edited
// by hand, so the two can't drift apart.
//   node tools/v3ktor/sync.js <V3KTOR checkout>            writes v3ktor/ from that checkout (and stamps the offline caches)
//   node tools/v3ktor/sync.js <V3KTOR checkout> --check    only compares; exits 1 if v3ktor/ isn't what that checkout builds
//
// What changes between the two, and why:
//  - paths: the app lives at /v3ktor/app/ (English) and /v3ktor/fr/app/ (French), its fonts in /v3ktor/fonts/, its icons in
//    /v3ktor/icons/; v3ktor.app serves them all from its root.
//  - the offline cache is this site's own kind (see SW below), not V3KTOR's sw.js: on v3ktor.app it clears every cache but its
//    own, which on v3ktor.org would clear the other tools' offline copies. Its storage needs no change: it only ever reads, writes
//    or removes keys that start with tc_, so it can't touch the other tools' data.
//  - the look, a little less like a game screen: letter spacing of 2px or more halved, faint text brought up to a readable
//    strength (white to at least 64%, gold to at least 82%), 9px text to 10px, no "//" before the tagline or the pause title,
//    and one plain line at the top of the first screen saying what it is.
//  - one sentence that names v3ktor.app as the place its typefaces come from.
// Every rule says how many times it must apply; if V3KTOR changes so a rule no longer fits, this stops instead of half-converting.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'v3ktor');
const src = process.argv[2], check = process.argv.includes('--check');
if (!src || !fs.existsSync(path.join(src, 'v3ktor_eng.html'))) { console.error('usage: node tools/v3ktor/sync.js <path to a checkout of tobiedavid/V3KTOR> [--check]'); process.exit(2); }
const git = (...a) => execFileSync('git', ['-C', src, ...a], { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD'), short = commit.slice(0, 7), dirty = git('status', '--porcelain', '--untracked-files=no') !== '';
if (dirty && !check) { console.error('the V3KTOR checkout has uncommitted changes; commit them first, so the copy names a real version'); process.exit(2); }

const LANGS = [
  { lang: 'en', file: 'v3ktor_eng.html', manifest: 'manifest-en.webmanifest', dir: 'app', cache: 'instrument',
    typefaces: ['its typefaces are served from v3ktor.app itself.', 'its typefaces are served from this site itself.'],
    tagline: ['>// Mapping the Self<', '>Mapping the Self<'], paused: ['>// TEST PAUSED<', '>TEST PAUSED<'],
    plain: 'V3KTOR · a reaction-time test on emotional words' },
  { lang: 'fr', file: 'v3ktor_fr.html', manifest: 'manifest-fr.webmanifest', dir: 'fr/app', cache: 'instrumentfr',
    typefaces: ['ses polices sont servies par v3ktor.app même.', 'ses polices sont servies par ce site même.'],
    tagline: ['>// Cartographier le Soi<', '>Cartographier le Soi<'], paused: ['>// TEST EN PAUSE<', '>TEST EN PAUSE<'],
    plain: 'V3KTOR · un test de temps de réaction sur des mots chargés d’émotion' },
];

function rule(s, name, re, to, want) {   // want: an exact count, or [min, max]
  const n = (s.match(re) || []).length, [lo, hi] = Array.isArray(want) ? want : [want, want];
  if (n < lo || n > hi) throw new Error(`${name}: found ${n} time(s), expected ${lo === hi ? lo : lo + ' to ' + hi}. V3KTOR changed; update tools/v3ktor/sync.js`);
  return s.replace(re, to);
}
const lit = s => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
const half = v => Math.max(1, Math.round(v * 2) / 4);   // 2→1, 2.5→1.25, 3→1.5, 4→2, 5→2.5, 6→3, 8→4, 10→5

function build(L) {
  let h = fs.readFileSync(path.join(src, L.file), 'utf8');
  const ver = (/const APP_VERSION='([^']+)'/.exec(h) || [])[1]; if (!ver) throw new Error(L.file + ': no APP_VERSION');
  // paths
  h = rule(h, 'fonts', /(['"(])\/fonts\//g, '$1/v3ktor/fonts/', [10, 10]);
  h = rule(h, 'manifest link', lit(`href="./${L.manifest}"`), 'href="manifest.webmanifest"', 1);
  h = rule(h, 'icon links', /href="\.\/icon-/g, 'href="/v3ktor/icons/icon-', 3);
  h = rule(h, 'the line on its typefaces', lit(L.typefaces[0]), L.typefaces[1], 1);
  // the look
  h = rule(h, 'wide letter spacing', /letter-spacing:(\s*)(\d+(?:\.\d+)?)px/g, (m, sp, v) => +v >= 2 ? `letter-spacing:${sp}${half(+v)}px` : m, [60, 200]);
  h = rule(h, 'the title letter spacing', lit('letter-spacing:clamp(6px,2vw,10px)'), 'letter-spacing:clamp(3px,1vw,5px)', 1);
  h = rule(h, 'faint white text', /(^|[^-])color:(\s*)rgba\(255,255,255,(0?\.\d+)\)/g, (m, b, sp, a) => `${b}color:${sp}rgba(255,255,255,${Math.max(+a, 0.64)})`, [60, 200]);
  h = rule(h, 'faint gold text', /(^|[^-])color:(\s*)rgba\(212,160,23,(0?\.\d+)\)/g, (m, b, sp, a) => `${b}color:${sp}rgba(212,160,23,${Math.max(+a, 0.82)})`, [40, 150]);
  h = rule(h, '9px text', /font-size:(\s*)9(?:\.5)?px/g, 'font-size:$110px', [10, 60]);
  h = rule(h, 'the // before the tagline', lit(L.tagline[0]), L.tagline[1], 1);
  h = rule(h, 'the // before the pause title', lit(L.paused[0]), L.paused[1], 2);   // the word session's and, since 1.7.2, the Hierarchy test's
  h = rule(h, 'the plain line on the first screen', /<div class="inv-offer inv-line">/g, `<div class="inv-trust inv-line" style="margin-bottom:10px">${L.plain}</div>\n    <div class="inv-offer inv-line">`, 1);
  // what it is, where it comes from, and the version the offline cache is named after
  h = rule(h, 'the head', /<head>/g, `<head>\n<!-- The V3KTOR instrument, as served on v3ktor.org. Built by tools/v3ktor/sync.js from tobiedavid/V3KTOR ${short} (${L.file}); edit it there, then rebuild. VER='${ver}+${short}' -->`, 1);
  return { html: h, ver: `${ver}+${short}` };
}

function manifest(L) {
  const m = JSON.parse(fs.readFileSync(path.join(src, L.manifest), 'utf8')), at = `/v3ktor/${L.dir}/`;
  Object.assign(m, { id: at, start_url: './', scope: './' });
  m.icons = m.icons.map(i => Object.assign({}, i, { src: i.src.replace(/^\/icon-/, '/v3ktor/icons/icon-') }));
  return JSON.stringify(m, null, 1) + '\n';
}

const FONTS = fs.readdirSync(path.join(src, 'fonts')).filter(f => /\.(woff2|txt)$/.test(f)).sort();
const ICONS = fs.readdirSync(src).filter(f => /^icon-.*\.png$/.test(f)).sort();
function sw(L, html, ver) {
  const name = `${L.cache}-${ver}-${crypto.createHash('sha256').update(html).digest('hex').slice(0, 8)}`;
  const shell = ['./', 'index.html', 'manifest.webmanifest', ...ICONS.map(f => '/v3ktor/icons/' + f), ...FONTS.filter(f => f.endsWith('.woff2')).map(f => '/v3ktor/fonts/' + f)];
  return `/* The V3KTOR instrument (${L.lang === 'en' ? 'English' : 'French'}) on v3ktor.org — offline cache. Built by tools/v3ktor/sync.js. Its cache names start with ${L.cache}-, and it
   clears only those: never another tool's offline copy (V3KTOR's own sw.js clears every cache on its site, which is right on v3ktor.app
   and wrong here). A new app version changes CACHE, so phones pick it up on the next open with a connection.
   Copyright (C) 2026  Tobie David · SPDX-License-Identifier: AGPL-3.0-or-later · https://github.com/tobiedavid/V3KTOR */
const CACHE='${name}';
const SHELL=${JSON.stringify(shell)};
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('${L.cache}-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET' || new URL(r.url).origin!==location.origin) return;
  if(r.mode==='navigate'){ /* the page: network first so updates arrive — on a weak signal, the cached copy after 3 seconds; offline, the cache right away */
    const net=fetch(r).then(res=>{ if(res.ok){ const cp=res.clone(); caches.open(CACHE).then(c=>c.put('index.html',cp)); } return res; });
    const slow=new Promise(ok=>setTimeout(ok,3000)).then(()=>caches.match('index.html'));
    e.respondWith(Promise.race([net.catch(()=>caches.match('index.html')), slow.then(c=>c||net)]));
    return; }
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r)));
});
`;
}

// everything the copy is made of, as path → contents
const files = new Map();
for (const L of LANGS) { const { html, ver } = build(L); files.set(`${L.dir}/index.html`, html); files.set(`${L.dir}/manifest.webmanifest`, manifest(L)); files.set(`${L.dir}/sw.js`, sw(L, html, ver)); }
for (const f of FONTS) files.set('fonts/' + f, fs.readFileSync(path.join(src, 'fonts', f)));
for (const f of ICONS) files.set('icons/' + f, fs.readFileSync(path.join(src, f)));
for (const f of ['LICENSE', 'DATA-SOURCES.md']) files.set(f, fs.readFileSync(path.join(src, f)));
files.set('source.json', JSON.stringify({ repository: 'https://github.com/tobiedavid/V3KTOR', commit, built_by: 'tools/v3ktor/sync.js' }, null, 1) + '\n');

const same = (p, c) => fs.existsSync(p) && Buffer.compare(fs.readFileSync(p), Buffer.isBuffer(c) ? c : Buffer.from(c)) === 0;
let differ = 0;
for (const [rel, c] of files) { const p = path.join(OUT, rel);
  if (same(p, c)) continue; differ++;
  if (check) { console.log('DIFFERS v3ktor/' + rel); continue; }
  fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); console.log('wrote v3ktor/' + rel); }
if (!check) {   // nothing of an older build left behind (README.md, index.html and img/ are this site's own: the note, the introduction page and its pictures)
  const keep = new Set([...files.keys(), 'README.md', 'index.html']);
  (function walk(d) { for (const n of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const p = path.join(d, n.name), rel = path.relative(OUT, p).split(path.sep).join('/');
    if (n.isDirectory()) walk(p); else if (!keep.has(rel) && !rel.startsWith('img/')) { fs.unlinkSync(p); console.log('removed v3ktor/' + rel); } } })(OUT);
}
console.log(`${check ? (differ ? differ + ' file(s) differ from' : 'v3ktor/ is what') : (differ ? 'built from' : 'already up to date with')} tobiedavid/V3KTOR ${short}${dirty ? ' (with uncommitted changes)' : ''}`);
process.exit(check && differ ? 1 : 0);
