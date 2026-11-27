// Check that a page renders an official PDF as written: every line of the PDF appears on the page (English), and
// every sentence on the page comes from the PDF. Run from the repo root:
//   node .claude/skills/official-document-page/scripts/compare_to_pdf.mjs \
//     src/content/weeks/final-project-guidelines.ts finalProjectGuidelines public/originals/final-project-guidelines.pdf \
//     [--fix "competitve=competitive" --fix "better then=better than"] [--allow "download the guidelines (pdf)"]
// --fix maps a typo in the PDF to the corrected wording used on the page; --allow lists page text that is
// expected to be extra (e.g. the download link). Exits 1 if anything is missing or extra.
import { execFileSync } from 'node:child_process'
import { loadTs } from '../../build-week-from-deck/scripts/load_ts.mjs'

const args = process.argv.slice(2)
const [modulePath, exportName, pdfPath] = args
if (!pdfPath) {
  console.error('usage: compare_to_pdf.mjs <module.ts> <exportName> <file.pdf> [--fix "a=b"] [--allow "text"]')
  process.exit(2)
}
const fixes = []
const allow = []
for (let i = 3; i < args.length; i += 2) {
  if (args[i] === '--fix') fixes.push(args[i + 1].split('='))
  if (args[i] === '--allow') allow.push(args[i + 1].toLowerCase())
}
const norm = (s) => {
  let x = s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/[​ ●○■]/g, ' ')
    .toLowerCase()
  for (const [a, b] of fixes) x = x.split(a.toLowerCase()).join(b.toLowerCase())
  return x
    .replace(/[^a-z0-9%+/.:'"()-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/ :/g, ':')
    .replace(/(^| )[0-9]{1,2}\. /g, '$1')
    .trim()
}
const pdfText = execFileSync('pdftotext', [pdfPath, '-'], { encoding: 'utf8' })
const pdf = norm(pdfText)
const w = (await loadTs(modulePath))[exportName]
let page = w.cover.titleHtml.en + ' '
const collect = (b) => {
  if (!b || typeof b !== 'object') return
  for (const v of Object.values(b)) if (v && typeof v === 'object' && typeof v.en === 'string') page += v.en + ' '
  ;(b.blocks || []).forEach(collect)
  ;(b.tabs || []).forEach((t) => t.blocks.forEach(collect))
  ;(b.items || []).forEach((i) => (page += i.en + ' '))
  ;(b.rows || []).forEach((r) => r.forEach((c) => (page += c.en + ' ')))
}
for (const s of w.sections) {
  page += s.headingHtml.en + ' '
  s.blocks.forEach(collect)
}
let pg = norm(page)
for (const a of allow) pg = pg.split(norm(a)).join(' ')
pg = pg.replace(/\s+/g, ' ')
const extra = pg
  .split(/(?<=[.!?:])\s+/)
  .map((x) => x.replace(/[.!?:]$/, '').trim())
  .filter((x) => x.length > 3 && !pdf.includes(x))
const missing = pdfText
  .split('\n')
  .map(norm)
  .filter((l) => l.length > 3 && !pg.includes(l))
console.log('PDF lines missing from the page:', missing.length ? missing : 'none')
console.log('page text not in the PDF:', extra.length ? extra : 'none')
if (missing.length || extra.length) process.exit(1)
console.log('\nOK: the page matches the PDF')
