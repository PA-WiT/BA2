// Build a week's Colab notebook from the Python strings in its code module, so the page and the notebook never drift.
// Run from the repo root:
//   node .claude/skills/build-week-from-deck/scripts/make_notebook.mjs src/content/weeks/week08Code.ts week08PythonCells \
//     titles.json intro.md public/notebooks/week-08-errors-and-reporting.ipynb
// titles.json: one markdown heading per cell, e.g. ["1. Describe the 20 Saturdays", "2. Standard error"].
// intro.md: the first markdown cell (title, what the notebook covers, run order, where the CSV comes from).
// Each cell becomes "## <title>" + the code. Re-run whenever a Python block on the page changes.
import fs from 'node:fs'
import { loadTs } from './load_ts.mjs'

const [codeModule, cellsExport, titlesPath, introPath, outPath] = process.argv.slice(2)
if (!outPath) {
  console.error('usage: make_notebook.mjs <codeModule.ts> <cellsExport> <titles.json> <intro.md> <out.ipynb>')
  process.exit(2)
}
const cellsCode = (await loadTs(codeModule))[cellsExport]
const titles = JSON.parse(fs.readFileSync(titlesPath, 'utf8'))
if (!Array.isArray(cellsCode) || cellsCode.length !== titles.length) {
  throw new Error(`${cellsExport} has ${cellsCode?.length} cells but titles.json has ${titles.length}`)
}
const lines = (s) => s.split('\n').map((l, i, a) => (i < a.length - 1 ? l + '\n' : l))
const cells = [{ cell_type: 'markdown', metadata: {}, source: lines(fs.readFileSync(introPath, 'utf8').trimEnd()) }]
cellsCode.forEach((code, i) => {
  cells.push({ cell_type: 'markdown', metadata: {}, source: lines('## ' + titles[i]) })
  cells.push({ cell_type: 'code', metadata: {}, execution_count: null, outputs: [], source: lines(code) })
})
const nb = {
  nbformat: 4,
  nbformat_minor: 4,
  metadata: { colab: { provenance: [] }, kernelspec: { name: 'python3', display_name: 'Python 3' }, language_info: { name: 'python' } },
  cells,
}
fs.writeFileSync(outPath, JSON.stringify(nb, null, 1) + '\n')
console.log(`${outPath}: ${cells.length} cells`)
