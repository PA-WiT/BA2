---
name: official-document-page
description: Turn an official document the user provides (program guidelines, rules, a syllabus PDF) into a page of the course app that renders it exactly as written - same headings, order and wording, EN/AR/FA, with the file downloadable - adding nothing. Use when the user attaches such a document and asks for a page/week about it, or asks a page to "match the original PDF, without additions".
---

# Official document page

How the Project Guidelines page (`src/content/weeks/final-project-guidelines.ts`) was made. The user's rule:
**match the original, no additions** - no analogies, examples, interpretation, recaps or quick checks.

## 0. Ask where it goes
If not stated, ask whether it is a numbered week or a page in a group (e.g. under "Final Project"). Read every page
of the document first.

## 1. Files
- Copy the upload to `public/originals/<slug>.pdf` and `chmod 644` it (uploads arrive as 600).
- `src/content/weeks/<slug>.ts` exports a `Week`: `id: '<slug>'`, `originalPdf: '/originals/<slug>.pdf'` (the cover's
  "View original PDF" button), `order` (weeks use their number; pages after the Final Project use 100+),
  `questions: []`, a cover whose title is the document's title, and a short time estimate.
- `src/content/registry.ts` loader and a `src/content/nav.ts` entry in the right group (subtitle = the document's
  own title). Optionally one link to the page from a related page (e.g. the Final Project hand-in section).

## 2. Content rules
- One `Section` per top-level heading of the document, in the same order; `navLabel` = the heading; sub-headings
  as `<h3>` inside the section. Keep lists as lists, nested exactly as in the document (`<ul>`/`<ol>` inside `<li>`),
  bold where the document is bold, URLs as links, file-name formats in `<code>`.
- Wording: the document's own sentences. Fix only obvious typos, and list each fix in the file header.
- The only addition allowed: one "Download … (PDF)" link (`<a href="/originals/<slug>.pdf" download>`) at the top.
- AR and FA: straight translations of the same text (generic masculine in Arabic); keep names, URLs, formats and
  examples unchanged.
- Closing notes and signatures stay as in the document.

## 3. Verify
From the repo root:
- `node .claude/skills/official-document-page/scripts/compare_to_pdf.mjs src/content/weeks/<slug>.ts <exportName> public/originals/<slug>.pdf --fix "typo=fixed" --allow "download the guidelines (pdf)"`
  must print "none" for both missing and extra text.
- `npx tsc -b && npm run lint && npm run build`.
- `node .claude/skills/build-week-from-deck/scripts/browser_check.cjs <slug> <scratchpad> --shots <section ids>`, look at
  the screenshots, and check the PDF URL returns 200.
- New branch, commit with the session's attribution lines, push; PR only on request.

## 4. Report
Say that the page now follows the document heading by heading, list the typo fixes and the one added download link,
and point out any conflict between the document and other pages (e.g. a rule that contradicts advice elsewhere),
offering to align them.
