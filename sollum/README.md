# Sollum

**The pivot.** One of the six tools of the V3KTOR™ Project, free and open-source, which look at one question at different levels:
- **Food Trial Log and Threshold Log:** the gut.
- **The Patch:** the body.
- **Sollum:** the pivot.
- **V3KTOR™:** the mind.
- **The Library:** explains what the others look at.

Sollum asks you to pick between pairs of words, a quarter-second apart, and keeps the order your choices make. On an ordinary day you get your normal. On a short-sleep, four-coffee, no-meal, three-beer day it shows whether "Tomorrow" still beats "Right now", and which links in the chain came before.

- **The page:** https://v3ktor.org/sollum/ (what it does and what it's based on)
- **The app:** https://v3ktor.org/sollum/app/ (it installs on a phone and works offline)
- **Free, private, bilingual (English and French).** No account, no ads, no server of its own.
  - Everything stays in the phone's browser storage.
  - Nothing is sent unless you write something in "Improve the app" and send it yourself.

## What it does
- **Test:** twin duels between words, plus one-shot duels on the habit you want to stop. The order, the hesitations and the flips are compared only against your own ordinary days.
- **Report an incident:** what happened, and when. On the same phone, The Patch's day summary fills in the hours before (sleep, caffeine, sugar, meals, drinks).
- **Your pattern:**
  - the vicious circle;
  - a scale that shows why reasons stop weighing anything near the pivot;
  - your own chain once you have one.
- **The message card:** your words from a good day, and who to call, shown when the readings say you're sliding.
  - Help lines for every province and territory, checked 8 Nov 2026.

Not a diagnosis, and not medical advice. It shows a pattern in your own choices; what you do with it is yours.

## How it's built
- **`sollum/app/index.html` is the whole app.** HTML, CSS, JavaScript and the word list are in one file, with no build step.
- **Install files:** `app/manifest.webmanifest`, `app/sw.js` (offline cache) and `app/icons/` make it installable.
- **`app/words.json`** is the word list beside the app. The app asks for it each time it opens with a connection, and replaces its built-in words only when the file holds a list it accepts: 10 words or more, each with `id`, `en`, `fr`, a `level` the app knows, a `side` (`h` or `p`) and a `twin` in the list, plus a `version`. The file ships with an empty list, so the app keeps its own words. It is there so that opening Sollum does not end with a "404" in the browser's log (it did until December 2026). `tests/sollum/words.test.js` holds a list put there to the app's rule.
- **`sollum/index.html`** is the website page; `img/` holds its screenshots.
- **`sollum/sw.js`** only cleans up after the app's first address (`/sollum/`, 8 Nov 2026): it clears that offline copy and removes itself.
- **Data:**
  - It reads The Patch's day summary from the shared `v3k.days.v1` table in this browser, only when both apps run on the same site and The Patch's sharing is on (off by default since The Patch 1.3.0). It never opens The Patch's own storage (since 0.8.1); a Patch backup pasted into Sollum is still read. It writes nothing there (since 0.8.0; on opening, it clears the `sollum` fields earlier versions wrote, and nothing else).
  - When asked, it writes a summary of its sessions to its own key (see below).

## Sharing the sessions (since 0.8.0)
For the page that will read the tools side by side (the bench, being built). **Off until the person turns it on** in Settings ("Share my sessions on this phone"). The screen says what it's for, what goes in and what never does, and shows the summary itself.

- **Key:** `v3k.slot.sollum.v1`, in this browser only. Rebuilt from the saved sessions and incidents on every save, so turning it on later loses nothing. Removed when sharing is turned off or everything is erased.
- **Window:** the last 180 days.
- **Backups:** a backup file doesn't carry the choice, and restoring one keeps this phone's own choice.
- **Envelope:** `{v:1, app:'sollum', lang, ver, pool, t, tz, roll, sessions, incidents}`. `roll` is The Patch's day-start hour when it's found, else 0.
- **Per session:** `t`, `date`, `hour`, `pool` (word-list version), `rounds`, `words`, `rt` (median tap, ms), `reflex`, `repeats`, `agreed`, `fog`;
  - `pull: {n, p}`: twin duels played, and how many went to the pull side; `duels`: each twin pair (keys from the shared word list) as `'p'` or `'h'`;
  - `habit`: whether any duel about the habit went to the pull side, `true`/`false`, or `null` with none;
  - `watch: {rank, of, gen}`: where the watch word sits in the order, out of how many words; `gen` goes up each time the watch word is changed, so a new word is never compared with an old one;
  - `levels`: the five levels (average rank of the pull side minus the steady side);
  - `hes`, `flips`, `moved`: counts of each reading; `tipped`: the levels that tipped;
  - `chips`: the day's answers (`sl`, `caf`, `al`, `fd`, and `cr` from The Patch); `links`: the heavy ones;
  - `normal`: ordinary days behind the normal at the time; `ordinary`: whether this day counts as one now; `slip`: an incident that day.
- **Per incident:** `date`, `start`, `end`, `t`, and `cost: {n, unit}` only when the unit is dollars or hours, else `null`.

**Never in it:** what the habit is. No goal, no watch word, no message, no contact, no incident's "what", no word of a duel about the habit, and no cost counted in drinks, cans or cigarettes. Nothing that differs by habit either: the number of habit duels and the "what you watch, today" answer stay out, because together they would point to the habit. `tests/sollum/share.test.js` plays one session for each habit and checks the summaries have the same shape.

## License
Copyright (C) 2026 Tobie David. Free software under the [GNU Affero General Public License](../LICENSE), version 3 or (at your option) any later version.

There are two extra terms under section 7 (full wording at the top of `app/index.html`):
- Every copy keeps this line in its About screen: "Made by Tobie and Claude. Free version at v3ktor.org/sollum."
- A changed version can't be presented as the original Sollum, and it has to say who changed it and when, next to that line: "Changed by [name] on [date]. Not checked by the original authors."
