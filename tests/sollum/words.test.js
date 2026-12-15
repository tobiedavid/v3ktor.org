// Sollum: the word list beside the app (sollum/app/words.json).
// The app asks for this file each time it opens, and replaces its built-in list only when the file holds a list it accepts. Until
// December 2026 the file was not there, so every opening of Sollum ended with one "404 not found" in the browser's log. Now the file is
// there with an empty list: the app finds it, sees nothing to use, and keeps its own words.
// This test holds the file to what the app checks, so that a list put there later is one the app will take, whole.
//   node tests/sollum/words.test.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), FILE = path.join(ROOT, 'sollum', 'app', 'words.json'), APP = fs.readFileSync(path.join(ROOT, 'sollum', 'app', 'index.html'), 'utf8');
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (detail ? '\n     ' + String(detail).slice(0, 500) : '')); } }

// what the app itself does with the file, read from its own code: the name it asks for, the fewest words it takes, the levels it knows
ok('the app still asks for a file of this name beside it', /fetch\('words\.json'/.test(APP));
const least = +(/j\.words\.length<(\d+)/.exec(APP) || [])[1], levels = Object.keys(Function('return ' + (/const LEVELS=(\{.*?\});/.exec(APP) || [, '{}'])[1])());
ok('the app’s own rule is found: the fewest words it takes, and its levels', least >= 2 && levels.length >= 2, `least ${least}, levels ${levels}`);

let j = null; try { j = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { ok('sollum/app/words.json is there and is JSON', false, e.message); }
if (j) {
  ok('sollum/app/words.json is there and is JSON', true);
  ok('it holds a list called "words"', Array.isArray(j.words), typeof j.words);
  const W = Array.isArray(j.words) ? j.words : [];
  if (!W.length) ok('the list is empty: the app keeps the words built into it', true);
  else {
    // a list the app would refuse is worse than none: the app would drop it without a word, and the person editing it would not know
    const ids = new Set(W.map(w => w && w.id));
    ok(`a list has ${least} words or more (the app drops a shorter one)`, W.length >= least, W.length);
    ok('no two words share an id', ids.size === W.length);
    const bad = W.filter(w => !(w && typeof w.id === 'string' && typeof w.en === 'string' && typeof w.fr === 'string' && levels.includes(w.level) && (w.side === 'h' || w.side === 'p') && ids.has(w.twin)));
    ok('every word has an id, English, French, a level the app knows, a side (h or p) and a twin that is in the list', bad.length === 0, JSON.stringify(bad.slice(0, 3)));
    ok('twins point at each other, one on each side', W.every(w => { const t = W.find(x => x.id === w.twin); return t && t.twin === w.id && t.side !== w.side && t.level === w.level; }));
    ok('a list says which version it is', typeof j.version === 'string' && j.version.length > 0, j.version);
  }
}
console.log(fail ? `\n${fail} FAILED, ${pass} passed` : `sollum words: all ${pass} checks passed`); process.exit(fail ? 1 : 0);
