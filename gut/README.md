# Food Trial Log

The first gauge of the V3KTOR Project: how the gut reacts to one food at a time, on a diet kept quiet so the reaction can be read. You report every stool, anything you eat that isn't on your list, and any gut symptom; the app tells you what to do each day, and keeps a list of the foods that upset you, to show a doctor or a pharmacist.

It is a log with rules for cutting foods and bringing them back. It isn't medical, dietitian or pharmacist advice, and its warning signs and marks haven't been reviewed by a clinician or a dietitian yet.

- **The page:** https://v3ktor.org/gut/ (French: https://v3ktor.org/gut/fr/)
- **The app:** https://v3ktor.org/gut/app/ (French: https://v3ktor.org/gut/fr/app/). It installs on a phone and works offline.
- **Free and private.** No account, no ads, no server of its own. Everything stays in the phone's browser storage; nothing is sent anywhere.

## How it works

The person picks one of three routes at the start.

- **Find the food** (for a gut that is loose now). Step 1: eat only the foods on your list, the same way every day, until you've had 2 good days in a row. Step 2: add one easy food a day until the list covers what your body needs. A bad day in step 1 names one food to stop; a bad day in step 2 takes the newest food off the list and sends you back to step 1. One food per bad day, never two.
- **One suspect at a time** (for trouble that comes and goes). Eat as usual, then stop one food or drink at a time and watch what changes.
- **Log only.** Reports without rules. This is the only route offered to people under 18.

A **bad day** is a mushy or watery stool, or cramps, gas or an upset stomach. A **calm day** is a finished day with something reported and nothing bad. A day with nothing reported is missing, never calm. A **warning sign** (black, pale, dark or heavy blood) makes a day neither calm nor bad.

**Trying a food again.** In step 2, after 2 good days, a food on the "Foods that upset you" list can be tried again: once a day for 3 days, then a day without. The app shows how often luck alone would have given a bad day in those 4 days, from the person's own days before the test.

**When it stops.** The app pauses and says to see a doctor on any of these: watery stool 3 days in a row; 3 bad days in a row on plain food only; no stretch of 7 good days in the first 2 weeks; 3 cuts in a row on the slow route that each ended with a bad day; 3 bad days in the last 7 with no food brought back in 2 weeks; and four patterns of blood. "Something's wrong", in the bar at the top, lists the signs that mean 911 or today.

**For a visit.** "Summary for my doctor" and "Show a pharmacist" turn the log into a page to show.

**Vitamins and minerals.** Eating only a few foods can leave a person short. The app adds up what the list gives on a usual day, on the same rules as The Patch and the Threshold Log (`shared/nutrition.js`), and offers easy foods that fill the gaps.

## What's here

| File | What it is |
|---|---|
| `index.html`, `fr/index.html` | the web page, English and French |
| `img/` | the page's pictures |
| `app/index.html` | the whole English app: styles, food table, rules and screens in one file |
| `fr/app/index.html` | the French app, a separate copy with its own saved data |
| `app/sw.js`, `app/manifest.webmanifest`, `app/icons/` (and the same under `fr/app/`) | the offline copy, the install file and the icons |

## Changing it

There is no build step. The two copies are edited by hand, together; they keep the same structure, line for line, so a change made at one line of the English file goes at the same line of the French one. Each keeps its own saved data: `v3k.gut.v1` and `v3k.gut.fr.v1`.

Two parts are written into both copies by tools, and must not be edited in the apps:

- **The food table**, from `data/foods.csv`: `node tools/foods/pack.js --write`. Run alone, it checks the apps hold exactly what the CSV gives.
- **The shared Nutrition pieces**, from `shared/`: `node tools/shared.js --write`.

After any change, run `node tools/stamp_cache.js` so the offline copy gets a new name and phones fetch the new file.

**Old saves.** A save from an older version is brought up to date when it is read (`migrate`). Saves made before 1.4.8, when one bad day could take two foods off the list, are repaired by `fixFalls`; `tests/gut/repair.test.js` holds the 13 cases.

The menu shows two numbers: the app's version, and the **rules version** (5 now). The rules version changes when the rules for cutting and adding foods change; "Summary for my doctor" carries it too, so a summary says which rules produced it.

## Where the numbers come from

- **Food values:** Health Canada's Canadian Nutrient File, 2015, under the Open Government Licence – Canada; blanks filled from the USDA's SR28, in the public domain. `data/README.md` says what each column holds.
- **The ! marks** (how often a kind of food upsets a gut, from ! to !!!!): a starting guess, not a test result, and not yet reviewed by a dietitian. The rules are in `data/README.md`, under "The Food Trial Log's gut groups and marks", and `tools/foods/pack.js` refuses a row that breaks them.
- **The method:** cutting foods and adding them back one at a time. The app's Questions cite Böhn and others (American Journal of Gastroenterology, 2013), Nybacka and others (The Lancet Gastroenterology & Hepatology, 2024) and the British Society of Gastroenterology's guideline on irritable bowel syndrome (2021).

## Tests

`node tests/run.js` runs everything; [tests/README.md](../tests/README.md) lists each test. For this app:

- `gut/repair.test.js`: the 13 repair cases, both copies.
- `gut/one-food.test.js`: one food comes off per bad day, and undoing the report puts it back.
- `gut/nutrition.test.js`: vitamins and minerals on the shared rules, both copies.
- `gut/share.test.js`: the shared days, both copies (below).
- `apps/load.test.js` and `apps/site.test.js` open the app and the page with the other tools.

Not tested: a real iPhone.

## The shared days (1.6.0)

Off until the person turns it on, under Menu → "Share my days on this phone" (not offered on the route for people under 18). When it is on, every save writes a summary of the last 180 days to the browser key `v3k.slot.gut.v1` (English copy) or `v3k.slot.gut.fr.v1` (French copy), where the other v3ktor.org tools on the same phone can read it. Turned off, or with everything erased, the key is removed. A backup never switches it on. Turning it on late loses nothing: the summary is rebuilt from the entries on every save.

```
{ v:1, app:'food-trial-log', lang, ver, t, tz, roll, route,
  days: { 'YYYY-MM-DD': { v, st:[[type, urgent, t], …], sym:[[codes, t], …], nostool, test } } }
```

- `v`: the day's verdict by the app's own rule: `calm`, `bad`, `warning` (a warning sign: neither calm nor bad), `open` (today, not finished), or `missing` (a finished day with nothing reported).
- `st`: the stool type, 1 hard to 4 watery, whether it was urgent, and its time. `sym`: the symptom codes (`gas`, `cramp`, `upset`, `crash`) and the time. A time is `null` when the person gave none.
- `test`: the day of a running test (1 for its first day), or `null`.
- Never in it: food names or keys (the food on test included), the lists, the answers about the person, or what a warning sign was.

`tests/gut/share.test.js` recounts every day from the entries.

## License

Copyright (C) 2026 Tobie David. Free software under the [GNU Affero General Public License](../LICENSE), version 3 or (at your option) any later version.

There are two extra terms under section 7 (full wording at the top of `app/index.html`):
- Every copy keeps this line in its About screen: "Made by Tobie and Claude. Free version at v3ktor.org/gut."
- A changed version can't be presented as the original Food Trial Log, and it has to say who changed it and when, next to that line: "Changed by [name] on [date]. Not checked by the original authors."
