---
name: simplify-week
description: Make an existing week page simpler from a given section on (or for named sections) - one running example only, plain-language explanations of symbols, analogies, shorter text and easier quick checks - without breaking stored progress. Use when the user says "regarding week N, from section M, make it simpler", "continue only with the jam stand examples", "make the questions easier".
---

# Simplify a week

How Weeks 6, 7 and 8 were simplified. Uses the scripts of `build-week-from-deck` for verification.

## 0. Pin the scope
Ask (one question each, with a recommended option) when not stated: which sections (e.g. "from section 7 on"),
whether the quick checks change too, and how far to go ("like the earlier simplified weeks" = running example only,
plain-words boxes, one analogy per section, easier questions). Sections before the start stay untouched.

## 1. Read before writing
Open the week's files and list, per section in scope: examples that are not the running example (deck datasets,
coins, spam filters, other companies' charts), long or technical passages, figures, and questions. Note symbols
students might not know (β₀ "beta zero", p, α, μ, x̄, σ, SE, R², precision/recall).

## 2. Rewrite rules
- **Running example only.** Replace every other example with one on the course's running example (BA2: the jam
  stand, `public/data/jam-tasting.csv`). If you must invent numbers, keep them tiny and say "a made-up example".
  Recompute every real number from the CSV.
- **Plain words.** Add a "Words in this section, in plain language" box that explains each symbol in one line
  ("β₀: the starting number", "SE: how much our average could be off, give or take").
- **One analogy per section**, everyday and concrete (darts, a kitchen scale, a road sign, a newspaper headline).
- **Shorter.** Cut lists to the 3–4 items that matter, cut tables to the rows students need, keep one recap.
- **Figures.** Drop deck figures that show another example; `git rm` their files; renumber `Figure 1…N`;
  redraw a needed idea as a small SVG on the running example.
- **Homework stays** unless the user asks; only fix wording that names removed content.
- Put the rewritten sections in a separate file when that keeps the main file readable (e.g. `week07Simple.ts`
  exporting `sections` and `questions`, spread into the week).

## 3. Questions (progress-safe)
- Easier wording with the **same meaning and the same answer** → keep the id.
- Different meaning or answer (new example, new concept) → **retire** the old id (delete the question and its
  `exercise`) and add a **new id** after the highest one used (`w07-q013`…). Never reuse an id.
- Questions should be answerable from the section in one step, on the running example, three short options.

## 4. Record it
- File header: "Later revision (simpler): from section N on … qXXX retired, qYYY added; figures … dropped".
- Update cross-references that pointed at removed content (e.g. "Section 5 uses α = 0.10").
- Regenerate the notebook if Python cells changed; adjust `timeEst` and the cover time.
- `docs/PLAN.md` status line.

## 5. Verify
From the repo root:
- `node .claude/skills/build-week-from-deck/scripts/check_week.mjs src/content/weeks/week-NN.ts weekNN <removed words...>`
  (e.g. `coin coaching spam`): ids, placement, figure numbering/files, unused files, and that the removed
  examples are gone.
- Recompute numbers in a scratch venv; `recalc_excel.py` for any changed Excel formula; run notebook cells.
- `npx tsc -b && npm run lint && npm run build`.
- `node .claude/skills/build-week-from-deck/scripts/browser_check.cjs week-NN <scratchpad> --shots <changed sections> --quiz "<section>|<new question text>|<index>"`
  and look at the screenshots.
- New branch (e.g. `feat/week-NN-simpler`), commit with the session's attribution lines, push; PR only on request.

## 6. Report
Per section: what it now says and which example it uses; what was removed; questions reworded / retired / added
(with their ids); any made-up numbers; then offer a PR.
