// Integrity check for one week (or any Week object) of the course app. Run from the repo root:
//   node .claude/skills/build-week-from-deck/scripts/check_week.mjs src/content/weeks/week-08.ts weekEight [leftoverWord ...]
// Checks: question ids unique, every question used exactly once and every exercise points to a real question,
// answers in range, figures numbered "Figure 1…N" in page order with every file present in public/, no unused
// files in the week's figure folder, EN/AR/FA present on prompts, a nav.ts entry and a registry.ts loader.
// Optional leftover words are searched (case-insensitive) in the English text of the sections; pass words that
// should be gone after a revision (e.g. "spam" "coin"). Exits 1 on any problem.
import fs from 'node:fs'
import path from 'node:path'
import { loadTs } from './load_ts.mjs'

const [modulePath, exportName, ...leftovers] = process.argv.slice(2)
if (!modulePath || !exportName) {
  console.error('usage: check_week.mjs <weekModule.ts> <exportName> [leftoverWord ...]')
  process.exit(2)
}
const w = (await loadTs(modulePath))[exportName]
if (!w) throw new Error(`Export ${exportName} not found in ${modulePath}`)
const problems = []
const ids = w.questions.map((q) => q.id)
const used = []
const figs = []
const english = []
const walk = (b) => {
  if (!b || typeof b !== 'object') return
  if (b.type === 'exercise') used.push(b.questionId)
  if (b.type === 'diagram') figs.push([b.fig.en, b.src])
  for (const v of Object.values(b)) {
    if (v && typeof v === 'object' && typeof v.en === 'string') english.push(v.en)
  }
  ;(b.tabs || []).forEach((t) => t.blocks.forEach(walk))
  ;(b.blocks || []).forEach(walk)
  ;(b.tasks || []).forEach((t) => (t.example || []).forEach(walk))
  ;(b.items || []).forEach((i) => i && english.push(i.en))
  ;(b.rows || []).forEach((r) => r.forEach((c) => english.push(c.en)))
}
w.sections.forEach((s) => {
  english.push(s.headingHtml.en)
  s.blocks.forEach(walk)
})

const dupes = ids.filter((id, i) => ids.indexOf(id) !== i)
if (dupes.length) problems.push(`duplicate question ids: ${dupes}`)
const unused = ids.filter((id) => !used.includes(id))
if (unused.length) problems.push(`questions never placed on the page: ${unused}`)
const missing = used.filter((id) => !ids.includes(id))
if (missing.length) problems.push(`exercises pointing to unknown questions: ${missing}`)
const twice = used.filter((id, i) => used.indexOf(id) !== i)
if (twice.length) problems.push(`questions placed twice: ${twice}`)
for (const q of w.questions) {
  if (q.answer < 0 || q.answer >= q.options.length) problems.push(`${q.id}: answer index out of range`)
  for (const k of ['en', 'ar', 'fa']) {
    if (!q.prompt[k]) problems.push(`${q.id}: prompt missing ${k}`)
    q.options.forEach((o, i) => { if (!o[k]) problems.push(`${q.id}: option ${i} missing ${k}`) })
  }
}
figs.forEach(([label, src], i) => {
  if (label !== `Figure ${i + 1}`) problems.push(`figure ${i + 1} is labelled "${label}" (${src})`)
  if (!fs.existsSync(path.join('public', src))) problems.push(`missing figure file public${src}`)
})
const dirs = [...new Set(figs.map(([, src]) => path.dirname(path.join('public', src))))]
for (const d of dirs) {
  for (const f of fs.readdirSync(d)) {
    if (!figs.some(([, src]) => path.join('public', src) === path.join(d, f))) problems.push(`unused file in ${d}: ${f}`)
  }
}
if (w.originalPdf && !fs.existsSync(path.join('public', w.originalPdf))) problems.push(`missing originalPdf public${w.originalPdf}`)
const nav = fs.readFileSync('src/content/nav.ts', 'utf8')
if (!nav.includes(`id: '${w.id}'`)) problems.push(`no nav.ts entry for ${w.id}`)
const registry = fs.readFileSync('src/content/registry.ts', 'utf8')
if (!registry.includes(`'${w.id}':`)) problems.push(`no registry.ts loader for ${w.id}`)
const text = english.join(' ').toLowerCase()
for (const word of leftovers) if (text.includes(word.toLowerCase())) problems.push(`leftover word found: "${word}"`)

console.log(`${w.id}: ${w.sections.length} sections, ${ids.length} questions, ${figs.length} figures`)
console.log(w.sections.map((s) => `  ${s.sectionLabel.en}: ${s.id}`).join('\n'))
if (problems.length) {
  console.log(`\n${problems.length} problem(s):\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
console.log('\nOK: no problems found')
