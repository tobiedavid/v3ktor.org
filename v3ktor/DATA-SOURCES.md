# V3KTOR — Data sources and their terms

V3KTOR's code is AGPL-3.0-or-later and its name is the subject of Canadian trademark
application 2476142 (CIPO, filed 19 May 2026) by Tobie David, to be assigned to a
registered society if the project grows. Some of the data inside the two app files is
**not** ours: it comes from published lexical norms, each under its own terms. Anyone who
redistributes, re-hosts or sells a build of V3KTOR takes on every one of these
obligations, not only the AGPL. Check them before you ship.

## What the app files carry (since version 1.2, 8 December 2026)

| Table in the file | Source | What is carried | Terms |
|---|---|---|---|
| `WARRINER` | Warriner, A. B., Kuperman, V., & Brysbaert, M. (2013). Norms of valence, arousal, and dominance for 13,915 English lemmas. *Behavior Research Methods*, 45, 1191–1207. Data from <https://crr.ugent.be/archives/1003> | Mean valence, arousal and dominance (scale 1 to 9) for 443 of the 516 pool words, **exactly as published** (columns `V.Mean.Sum`, `A.Mean.Sum`, `D.Mean.Sum`). The French pool carries the value of the English word each French word translates. | [Creative Commons Attribution-NonCommercial-NoDerivs 3.0 Unported](https://creativecommons.org/licenses/by-nc-nd/3.0/). Copy with credit for non-commercial use. **Do not change the numbers** in the table; the app rescales them in code when it reads them. **Commercial use needs the authors' permission.** Not covered by the AGPL. |
| `ESTIMATES` | The V3KTOR Project (made by Claude, most of them in May 2026) | Values (0 to 1) for the 73 pool words the norms above did not rate. Marked ~ in the app wherever a list depends on them. | AGPL, like the code. They are estimates, not crowd norms. |
| `WORD_FREQ` (English file) | SUBTLEX-US — Brysbaert, M., & New, B. (2009), *Behavior Research Methods*, 41, 977–990 | A frequency value on the Zipf scale for the 516 English pool words | The paper says the frequencies are "freely available for research purposes". **No licence beyond that is stated at the source** (checked 7 December 2026). Treat as non-commercial research use, with credit. |
| `WORD_FREQ` (French file) | Lexique 3.83 — New, B., Pallier, C., Brysbaert, M., & Ferrand, L. (2004), *Behavior Research Methods, Instruments, & Computers*, 36, 516–524. <http://www.lexique.org> | A frequency value on the Zipf scale for 515 French pool words, converted from Lexique's film-subtitle frequencies | [Creative Commons Attribution-ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Credit required; this derived table stays under the same licence. Not covered by the AGPL. |
| Fonts | Bebas Neue, Cormorant Garamond, JetBrains Mono | Font files in `fonts/` | SIL Open Font License; licence texts beside the files. |

How the app reads the crowd values: the midpoint of the published scale, 5, is placed at 0.5
and one scale point is worth 0.15. A word counts as clearly negative below 4.0 and clearly
positive above 6.0, a full point from the midpoint.

## What earlier versions carried

- **Version 1.1 (October to 8 December 2026):** the NRC VAD Lexicon v2.1 (Mohammad, 2018;
  National Research Council Canada) for 501 words. Its terms say "Do not redistribute the data",
  so it was replaced. Sessions recorded then are stamped with that pool.
- **Version 1.0 (May 2026, the Zenodo deposit):** the project's own estimated values for all words.

## Used for analysis only, never carried in the app files

These were used inside the project to review the pool and to check one crowd against another.

| Source | Used for | Terms |
|---|---|---|
| **Glasgow Norms** — Scott, G. G., Keitel, A., Becirspahic, M., Yao, B., & Sereno, S. C. (2019), *BRM* | Imageability, familiarity, a second crowd for valence | The article is CC BY 4.0; the norms are its supplementary file. |
| **English word prevalence** — Brysbaert, M., Mandera, P., McCormick, S. F., & Keuleers, E. (2019), *BRM* | Share of native speakers who know each word; pool review | Published with the paper (OSF); cite. |
| **English Lexicon Project** — Balota, D. A., et al. (2007), *BRM* | Lexical-decision times and accuracy; pool review | **No published data licence** (checked 25 October 2026). Copyright applies by default; ask before any redistribution (elp@artsci.wustl.edu). |
| **French Lexicon Project** — Ferrand, L., New, B., Brysbaert, M., et al. (2010), *BRM* | French lexical-decision times and error rates; pool review | Published with the paper; same caution as above where no licence is stated. |
| **FAN, French affective norms** — Monnier, C., & Syssau, A. (2014), *BRM* | French valence and arousal for 121 pool words; disagreement check | Supplementary material of the paper; cite. |
| **NRC VAD Lexicon v2.1** — Mohammad, S. M. (2018, 2025) | Comparison of crowds | Non-commercial research and education; no redistribution. |

## What this means for a fork

- A **free, non-commercial** build that keeps the credits and leaves the `WARRINER` table
  unchanged is within all of the terms above. What counts is the use, not who you are: a
  non-profit that charges for the app is making a commercial use.
- A **paid** product cannot ship the `WARRINER` table without the authors' permission, and
  should clear SUBTLEX-US with its authors. It would have to bring its own word values.
- The Lexique-derived table must stay under CC BY-SA 4.0 in any copy.
- The AGPL separately requires any hosted version to offer its full source to its users, and
  the two added terms keep the line "Made by Tobie and Claude" on every copy.
- "V3KTOR" and the logo may not be used on a modified build without permission from the
  trademark holder.

## Citing V3KTOR

If you use the instrument or its file format in published work, cite the
Zenodo records (method 10.5281/zenodo.20277360, format 10.5281/zenodo.20277659,
software 10.5281/zenodo.20277820), the repository release (version and commit),
and the sources above that your analysis depends on. Participants' exports stamp the pool and protocol hash;
report them.

*Terms summarised in good faith as of 8 December 2026; the linked originals govern. This is not legal advice.*
