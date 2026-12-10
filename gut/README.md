# Food Trial Log

The first gauge of the V3KTOR Project: how the gut reacts to one food at a time, on a diet kept quiet so the reaction can be read. The landing pages are `index.html` (English) and `fr/index.html` (French); the app is `app/index.html` and its French copy `fr/app/index.html`, each a single file with its own saved data (`v3k.gut.v1`, `v3k.gut.fr.v1`). Both copies are edited together; `tests/gut/` checks them in both languages.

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
