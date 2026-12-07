# The V3KTOR™ Instrument on v3ktor.org

- **English:** https://v3ktor.org/v3ktor/app/ · **French:** https://v3ktor.org/v3ktor/fr/app/
- **Its own home:** https://v3ktor.app, from [tobiedavid/V3KTOR](https://github.com/tobiedavid/V3KTOR) (method paper, file format and software on Zenodo). That site keeps running as it is.

Everything in this folder except this note is **built, not written**: `tools/v3ktor/sync.js` copies the app from a checkout of tobiedavid/V3KTOR and `source.json` names the commit. To change the instrument, change it there, then rebuild here:

    node tools/v3ktor/sync.js ../V3KTOR            # writes v3ktor/ from that checkout, and names the offline caches
    node tools/v3ktor/sync.js ../V3KTOR --check    # only compares

What the build changes, and why (the details are at the top of `tools/v3ktor/sync.js`):
- **Paths.** The app is at `/v3ktor/app/` and `/v3ktor/fr/app/`, its fonts in `fonts/`, its icons in `icons/`.
- **Its offline cache.** It is this site's kind (`instrument-…`, `instrumentfr-…`) and clears only its own old copies. V3KTOR's own `sw.js` clears every cache on its site, which is right on v3ktor.app and would wipe the other tools' offline copies here.
- **The look.** It is a little less like a game screen: letter spacing of 2px or more is halved, faint text is brought up to a readable strength, 9px text goes to 10px, the tagline and pause title lose their `//`, and the first screen opens on one plain line saying what it is.

**Storage.** The instrument only ever reads, writes or removes keys that start with `tc_`, so it can't touch the other tools' entries. On a browser, v3ktor.app and v3ktor.org are two sites, so sessions saved on one don't show on the other. To bring them over, use **Export** in the instrument at v3ktor.app, then **Import** here. Import replaces this copy's V3KTOR data only.

`tests/v3ktor/copy.test.js` and `tests/v3ktor/neighbours.test.js` check all of this.
