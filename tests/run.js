// Runs every test in this folder, one after the other, and says which passed.
//   node tests/run.js               everything (the screen tests need Playwright with Chromium)
//   node tests/run.js --no-browser  only the tests that run on plain Node
//   node tests/run.js --browser     only the tests that drive a browser
const { spawnSync } = require('child_process'), path = require('path');
const TESTS = [
  ['threshold/engine.test.js', false, 'Threshold Log: one check or more for each reading rule'],
  ['gut/repair.test.js', false, 'Food Trial Log: the 13 repair cases, English and French'],
  ['../tools/threshold/build.js', false, 'the Threshold Log ships exactly what its source in tools/threshold/src builds'],
  ['../tools/foods/pack.js', false, 'The Patch and the Food Trial Log hold the foods in data/foods.csv'],
  ['../tools/shared.js', false, 'every app holds the current copy of shared/ (the Nutrition rules)'],
  ['../tools/stamp_cache.js', false, 'every app’s offline cache carries its file’s name', ['--check']],
  ['v3ktor/copy.test.js', false, 'The V3KTOR instrument here: safe beside the other tools, its files all here, built from a named V3KTOR commit'],
  ['library/cards.test.js', false, 'The Library: every card in both languages, its grades, its sources, and the words and voice it keeps'],
  ['sollum/words.test.js', false, 'Sollum: the word list beside the app is there, and is empty or a list the app will take'],
  ['apps/load.test.js', true, 'every page and app loads, with no script error and no request to another site'],
  ['apps/site.test.js', true, 'the site as a whole: one language for every page, previews, addresses, sitemap, contact'],
  ['sollum/lock.test.js', true, 'Sollum: the optional PIN, the backup that never carries it, and the request to keep the data'],
  ['sollum/share.test.js', true, 'Sollum shares a summary of its sessions on the phone only when asked: recounted, never the habit, the same shape for every habit, backups keep the phone\'s choice'],
  ['patch/needs.test.js', true, 'The Patch: the daily needs of 131 made-up people, unchanged'],
  ['patch/wrench.test.js', true, 'The Patch: the wrench above the Nutrition bars, and the answers shared on the phone'],
  ['patch/share.test.js', true, 'The Patch shares its day summary only when asked: a new phone starts off, the screen, rebuilt with the day-start hour, Sollum and the instrument read nothing else of The Patch'],
  ['patch/load.test.js', true, 'The Patch: the day\'s load, one optional tap in the check-in; never blocks finishing; shared as a word, never guessed'],
  ['patterns/read.test.js', true, 'Patterns reads what the five tools share on the phone, changes none of it: coverage, the day rule, both copies, each line recounted, overlap, zoom, the day\'s hours, dated events'],
  ['patterns/compare.test.js', true, 'Patterns: Compare (a condition, a mark, a change; same day or next; illness days left out) and the bench (a change, its safety facts, What I saw)'],
  ['patterns/backup.test.js', true, 'Patterns: the backup of its own events and settings, a restore after an erase, and files it refuses without changing anything'],
  ['patch/history.test.js', true, 'The Patch: History compares days fairly, and its sections and Ask an AI agree'],
  ['patch/restore.test.js', true, 'The Patch: a backup file cannot put markup on the restore screen'],
  ['gut/nutrition.test.js', true, 'Food Trial Log: Nutrition on the shared rules, the wrench, and the answers shared with The Patch'],
  ['threshold/nutrition.test.js', true, 'Threshold Log: the reference on the shared rules, the wrench, and the answers shared on the phone'],
  ['gut/one-food.test.js', true, 'Food Trial Log: one food comes off per bad day'],
  ['gut/share.test.js', true, 'Food Trial Log: the days it shares on the phone, both copies, off until asked, recounted; food names and warning-sign details stay out'],
  ['gut/stool-note.test.js', true, 'Food Trial Log: the note on a loose stool soon after eating, once, with its link to The Library, English and French'],
  ['threshold/import.test.js', true, 'Threshold Log: the import equals the Food Trial Log’s own lists'],
  ['threshold/share.test.js', true, 'Threshold Log: the days it shares on the phone, off until asked, recounted; food names and the person’s own words stay out'],
  ['threshold/additives.test.js', true, 'The Threshold Log: emulsifiers and thickeners, four lines kept apart; the table tags by kind, never polysorbate 80; the label form names each'],
  ['threshold/screens.test.js', true, 'Threshold Log: every screen, both languages, 320 pixels, keyboard, offline'],
  ['threshold/people.test.js', true, 'Threshold Log: two made-up people, six weeks each, every count recounted'],
  ['threshold/stool-note.test.js', true, 'Threshold Log: the note on a stool soon after eating, once, with its link to The Library'],
  ['threshold/chance.test.js', true, 'Threshold Log: the word beside a row, held to chance (effects dealt at random, thousands of times) and to a planted rule'],
  ['v3ktor/neighbours.test.js', true, 'The V3KTOR instrument leaves the other tools alone: their offline copies, and their entries when a backup comes in'],
  ['v3ktor/body.test.js', true, 'The V3KTOR instrument beside the body: The Patch’s days next to each session, off until asked, read and never written'],
  ['v3ktor/yes.test.js', true, 'The V3KTOR instrument shows the share of yes where it showed the composite: rows, by mood, after a session; the composite still stored and exported'],
  ['v3ktor/raw.test.js', true, 'The V3KTOR instrument\'s press-by-press log: a real session with real taps, every word served in order with its hold and its clock, the breaks, the unanswered and the dropped word; exported and read back exactly'],
  ['v3ktor/hierarchy.test.js', true, 'The V3KTOR instrument\'s Hierarchy tab: closed until 3 sessions, a whole versus test by touch, every pick saved raw with its time, hold, places and gap, the chooser\'s order back from the picks, QUIT keeps picks, sessions untouched'],
  ['v3ktor/share.test.js', true, 'The V3KTOR instrument shares a summary of its sessions on the phone only when asked: recounted, no words or answers, clusters only behind their own switch, backups keep the phone\'s choice'],
  ['library/screens.test.js', true, 'The Library: every picture, both languages, 320 pixels, labels inside, keyboard, swipe, addresses'],
];
const only = process.argv.includes('--no-browser') ? false : process.argv.includes('--browser') ? true : null; let failed = 0;
for (const [file, browser, what, args] of TESTS) { if (only !== null && browser !== only) continue;
  const t0 = Date.now(), r = spawnSync(process.execPath, [path.join(__dirname, file)].concat(args || []), { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || ''), last = out.trim().split('\n').pop() || '';
  if (r.status === 0) console.log(`ok    ${what}  (${last.replace(/^ok\s+/, '')}, ${Math.round((Date.now() - t0) / 1000)} s)`);
  else { failed++; console.log(`FAIL  ${what}\n${out.trim().split('\n').map(l => '      ' + l).join('\n')}`); } }
console.log(failed ? `\n${failed} test file${failed > 1 ? 's' : ''} failed` : '\nall tests passed'); process.exit(failed ? 1 : 0);
