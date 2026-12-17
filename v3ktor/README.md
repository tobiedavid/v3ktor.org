# The V3KTOR™ Instrument on v3ktor.org

> **Not a shortcut to AI alignment.** A V3KTOR baseline or export maps far more than reaction times: over many sessions it shows what a person has settled, what they still weigh, where they part from the crowd, and what moves them. That is exactly why it must not steer an AI. It isn't intentions or context, and it isn't validated. Please don't use it to configure, steer or "align" an AI agent, least of all one running locally without safeguards. Reactions aren't intentions; a map carries a person's bad days as well as their good ones; and mapping a person properly is meant to take a year or more, in stages. The license can't stop anyone. This note says plainly that it would be a misuse.
>
> **Pas un raccourci pour aligner une IA.** Une base ou un export V3KTOR montre bien plus que des temps de réaction : sur de nombreuses séances, on y voit ce qu'une personne a tranché, ce qu'elle pèse encore, où elle se sépare de la foule et ce qui la fait bouger. C'est justement pour ça qu'il ne doit pas orienter une IA. Ce ne sont ni des intentions ni un contexte, et ce n'est pas validé. Merci de ne pas s'en servir pour configurer, orienter ou « aligner » un agent d'IA, encore moins un agent qui tourne en local sans garde-fous. Une réaction n'est pas une intention ; une carte garde les mauvais jours d'une personne autant que les bons ; et cartographier une personne comme il faut doit prendre un an ou plus, par étapes. La licence ne peut empêcher personne. Cette note dit clairement que ce serait un mauvais usage.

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
