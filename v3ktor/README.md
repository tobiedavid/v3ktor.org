# The V3KTOR™ Instrument on v3ktor.org

- **English:** https://v3ktor.org/v3ktor/app/ · **French:** https://v3ktor.org/v3ktor/fr/app/
- **Its source:** [tobiedavid/V3KTOR](https://github.com/tobiedavid/V3KTOR) (method paper, file format and software on Zenodo). Since December 2026 this site is the instrument's only home: v3ktor.app redirects here.

- **Its introduction page:** https://v3ktor.org/v3ktor/ (`index.html` and `img/`, written here; the pictures are of a made-up person).

Everything in this folder except this note, `index.html` and `img/` is **built, not written**: `tools/v3ktor/sync.js` copies the app from a checkout of tobiedavid/V3KTOR and `source.json` names the commit. To change the instrument, change it there, then rebuild here:

    node tools/v3ktor/sync.js ../V3KTOR            # writes v3ktor/ from that checkout, and names the offline caches
    node tools/v3ktor/sync.js ../V3KTOR --check    # only compares

What the build changes, and why (the details are at the top of `tools/v3ktor/sync.js`):
- **Paths.** The app is at `/v3ktor/app/` and `/v3ktor/fr/app/`, its fonts in `fonts/`, its icons in `icons/`.
- **Its offline cache.** It is this site's kind (`instrument-…`, `instrumentfr-…`) and clears only its own old copies. V3KTOR's own `sw.js` clears every cache on its site, which is right on v3ktor.app and would wipe the other tools' offline copies here.
- **The look.** It is a little less like a game screen: letter spacing of 2px or more is halved, faint text is brought up to a readable strength, 9px text goes to 10px, the tagline and pause title lose their `//`, and the first screen opens on one plain line saying what it is.

**Storage.** The instrument only ever reads, writes or removes keys that start with `tc_`, so it can't touch the other tools' entries. v3ktor.app now redirects here. Sessions that were saved in a browser on v3ktor.app stayed in that browser's storage for v3ktor.app, where this site can't read them. The way across is https://v3ktor.app/export.html (in tobiedavid/V3KTOR): it saves them as a backup file that **Import** reads, and can join them with a backup exported here first, so sessions done on both sites are all kept. The instrument's page links to it. **Import** replaces this copy's V3KTOR data only.

`tests/v3ktor/copy.test.js` and `tests/v3ktor/neighbours.test.js` check all of this.
