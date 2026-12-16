# Patterns

Your v3ktor.org tools side by side on one timeline, each against your own usual. It reads what the other tools share **on the same phone**, and changes none of them. Bilingual (EN/FR, « tu » inside the app). Version 0.1.0, the first of three parts (see `claude/PLAN-PATTERNS.md` in the project): this part is the reading and the picture. Choosing a target, the suspects, and the bench (where one thing is tested at a time) come next.

The app is at `/patterns/app/`. It isn't on the home page yet; it will be once the target and suspects are in.

## What it reads

Nothing unless the person turned sharing on in a tool. Each key is the tool's own, written by the tool (see each tool's README for the exact shape):

| Tool | Key | Where the person turns it on |
|---|---|---|
| V3KTOR instrument | `v3k.slot.v3ktor.v1`, `v3k.slot.v3ktor.fr.v1` | Settings → SHARE MY SESSIONS ON THIS PHONE |
| Sollum | `v3k.slot.sollum.v1` | Settings → Share my sessions on this phone |
| The Patch | `v3k.days.v1` (its `patch` field per day) | Menu → Share my days on this phone |
| Food Trial Log | `v3k.slot.gut.v1`, `v3k.slot.gut.fr.v1` | Menu → Share my days on this phone |
| Threshold Log | `v3k.slot.threshold.v1` | Menu → Share my days on this phone |

Both language copies of a tool are read. Sessions are merged by their time; for days both copies hold, the copy written last wins.

**It writes** only its own key, `v3k.patterns.v1`: the dated events, the lines chosen for the overlap and which are flipped, the view, the zoom, the language, and whether example days are on. Erase in the menu removes it. `tests/patterns/read.test.js` checks that no tool's key is ever changed.

## One rule for a day

A day starts at The Patch's day-start hour (the latest day that carries it), else the Threshold Log's or the Food Trial Log's, else 4 a.m. Sessions (the instrument, Sollum) are placed by their time with that rule, so a sitting at 3 a.m. counts on the day before when days start at 4 or 5. Day-keyed tools keep their own day keys.

## The lines

| Line | From | Value |
|---|---|---|
| V3KTOR: share of yes | the instrument | yes ÷ (yes + no) over the day's sittings added together; sittings under 10 words left out. A short mark shows the share the words would usually get (`expect`), when known. |
| Sollum: duels to the pull side | Sollum | duels to the pull side ÷ duels, the day's sessions added together |
| Sollum: incidents | Sollum | a mark on an incident's day |
| Sleep, energy (1 to 5), caffeine (mg), drinks, sugar (servings), how heavy the day was (0 light, 1 usual, 2 heavy), calories, crashes | The Patch | as The Patch shares them |
| Food Trial Log: bad days | Food Trial Log | a mark on a `bad` day, a small dot on a `calm` one |
| Threshold Log: physical effects, psychological effects | Threshold Log | count per day |
| Each compound and nutrient, estimated | Threshold Log | the day's estimated amount, in its own unit; names copied from the Threshold Log (the test checks they match) |

**The usual** for a line is the median of every day the tools hold, and its spread the median distance from it (×1.4826, the usual scaling; the standard deviation when that is zero).

## The views

- **Side by side:** each line in its own units, its usual dashed. Dated events are shaded (an event with no end is a dashed mark). A tap on a day opens it.
- **Overlap:** up to three lines on one chart, each as its distance from its own usual, clipped at three spreads. Up means more of it. The person can flip a line to read it the other way; the app doesn't decide which way is rougher. "Mix up the body lines' days" mixes the body lines' days in a fixed order, leaving the mind lines in place, so the two can be compared. The text describes the comparison and leaves the conclusion to the person.
- **Zoom:** 90, 28 or 7 days, or one day. One day shows every timed entry from the five tools, hour by hour, from the day's start to the next, with the day's values.
- **Dated events:** an illness, a new medication or supplement, a vaccine, other; from, to (optional), a note. Kept in this app only.
- **Example days:** made up, labelled at the top of every screen, written into no tool.

## Wording

It reports what was recorded and how it compares, and says so at the foot of the page. It doesn't call anything a cause, a coincidence or proof.

## Licence

AGPL-3.0-or-later with the two section 7 terms, as in the file header: the About screen keeps "Made by Tobie and Claude. Free version at v3ktor.org/patterns."
