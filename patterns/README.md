# Patterns

Your v3ktor.org tools side by side on one timeline, each against your own usual. It reads what the other tools share **on the same phone**, and changes none of them. Bilingual (EN/FR, « tu » inside the app). Version 0.2.5. Patterns shows lines and doesn't judge (plan version 4, 16 December 2026): it names no suspect, ranks nothing, and puts no word on how strong anything is. Each tool judges its own things. The person looks, compares, and decides what to test.

The app is at `/patterns/app/`. It isn't on the home page yet.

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

**It writes** only its own key, `v3k.patterns.v1`: the dated events and changes being tested (with what the person saw), the lines chosen for the overlap and which are flipped, the Compare choices, the view, the zoom, the language, and whether example days are on. Erase in the menu removes it. `tests/patterns/read.test.js` checks that no tool's key is ever changed.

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

## Compare (0.2.0)

The person picks how to split the days, and the same lines are drawn for each group: one dot per day, a bar at the middle (the median), and the number of days. Colours only tell the groups apart. A small group is drawn like any other, with its count and no warning.

- **A date or a change:** before, from it on (or during a change), and after a change that ended. Days on each side: auto (the shorter side, up to 28), 7, 14, 28 or all.
- **A condition:** any line, under a cut the person sets (it starts at their usual) against at or over it.
- **A mark:** a crash, a heavy day, a bad gut day, a Sollum incident, or any dated event, against the other days.
- **The same day or the next day,** for a condition or a mark. The line that makes the split is always read on its own days and says so; the other lines are read on the days chosen. A day after the last day held is never counted.
- **Leave out days during an illness:** off at first; when on, the screen says how many days it left out.
- One line of limits, as a fact: a before and after moves with everything else that changed in those weeks; a condition and the lines beside it can have a third thing in common.

### Over time (0.2.1)

Above the group-by-group dots, Compare draws the chosen lines over time on one chart, the same up-to-three lines as Overlap, each as its distance from the person's own usual. For a date or a change, the before, during and after days are shaded in the groups' colours; for a condition or a mark, a coloured tick under each day shows its group. It covers the groups' days, at most the last 90. Tapping it opens nothing.

**Days with nothing logged.** Everywhere a line is drawn (Side by side, Overlap, Compare over time), the line goes thin and dotted across days with nothing logged: the two ends are real, nothing between them is. A group with unlogged days says "logged 9 of 15 days" instead of "15 days". There is no warning and no guess about what an unlogged day was.

**Past the edge (0.2.2).** Overlap and Compare's chart run from 3 typical spreads below the usual to 3 above. A day beyond that isn't laid flat along the edge, which would read as a value it didn't have: the line runs off the chart, and the day gets an open arrow at the edge pointing the way it went, with its real value in the arrow's title.

**The chart's height (0.2.4).** Overlap and Compare's chart grow to fit the biggest distance in the days shown, from 3 to 8 typical spreads (one shared height for the lines on it). Before, the height was fixed at 3: a person whose sleep is usually steady has a small spread, so every short night, the day most worth seeing, ran off the chart. Past 8 spreads, the line still runs off and the day gets its open arrow. The text under each chart says the chart grows.

**Compare opens on the change being tested (0.2.4).** With a date split and nothing picked yet, Compare opens on the newest change on the bench. Once the person picks "a date I pick" or a date of their own, nothing is picked for them again. For a condition or a mark, the chart over time shows the last 28 days of its groups, with a switch to 90: 90 days of three lines on a phone was a tangle.

**A backup of its own (0.2.6).** The logs stay in each tool, with that tool's backup; Patterns holds only the dated events, their notes and its settings. Menu → Backup saves those as a file (`patterns-backup-YYYY-MM-DD.json`) and shows the text to copy where a download doesn't work. Restore reads the file back: a file that isn't a Patterns backup, or one whose events can't be read, changes nothing; events that can't be read are left out and counted. The language in use stays. Tested in `tests/patterns/backup.test.js`.

**Another mix (0.2.5).** One mix of the body lines' days can line up with the mind lines by chance too. With the lines mixed up, "Another mix" draws a different mix (each mix is fixed by its number, so mix 1 is always the same days), and the text says to look at a few mixes before comparing them with the real days. Turning mixing off and on starts again at mix 1. Still no number on how strong anything is.

**The numbers, day by day (0.2.3).** Under each line chart (Side by side, Overlap, Compare over time), a closed list gives the same lines in words, one day per row, newest first, with the day's group in Compare. It is there for a screen reader, which can't read the shape of a line, and for anyone who wants the numbers. A day with nothing logged says so. An open list stays open when the screen is drawn again.

## The bench (0.2.0)

"Mark a change" records a change the person is testing: a name in their own words, and a start; "It stopped today" sets its end. It is shaded on every line in blue. Its "Compare" opens before, during and after. "What I saw" keeps the person's own words, dated; Patterns adds nothing to them and computes no result. Marking a change shows, once, some facts about safety: allergy signs, prescribed medication, stopping heavy drinking, a substance someone is trying to stop.

## Wording

It reports what was recorded and how it compares, and says so at the foot of the page. It doesn't call anything a cause, a coincidence or proof.

## Licence

AGPL-3.0-or-later with the two section 7 terms, as in the file header: the About screen keeps "Made by Tobie and Claude. Free version at v3ktor.org/patterns."

## The website page

[patterns/index.html](index.html) is the page at https://v3ktor.org/patterns/, in the same form as the other tools' pages: what it shows and what it can't see, the three ways to look, the bench, what it won't do and why, how to start (where sharing is in each tool), your data, and installing it. Its pictures are taken from the app with its example days: `node tools/patterns/pictures.js <folder>`, then `python3 tools/patterns/pictures_webp.py <folder>` writes `patterns/img/*.webp` (only the ones that changed).
