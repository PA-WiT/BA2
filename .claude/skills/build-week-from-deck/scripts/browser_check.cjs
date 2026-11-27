// Browser check for one page of the course app, with the repo's dev server. Run from the repo root:
//   node .claude/skills/build-week-from-deck/scripts/browser_check.cjs week-08 /path/to/outdir \
//     --shots measuring-error,charts --quiz "measuring-error|What share of the mouldy jars|1"
// Starts `npx vite --port 5179 --strictPort`, opens /week/<id>, and reports: section, figure and quick-check counts,
// broken images, the optional quiz (section id | text from the question prompt | 0-based index of the right
// option) graded through the UI, right-to-left in Farsi, horizontal overflow at 390 px, and console errors or
// HTTP failures. Saves screenshots of the listed section ids to outdir (look at them). Exits 1 on any problem.
// Uses the preinstalled Playwright; do not run `playwright install`.
const { spawn } = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  ;({ chromium } = require('/opt/node22/lib/node_modules/playwright'))
}

const [weekId, outDir, ...rest] = process.argv.slice(2)
if (!weekId || !outDir) {
  console.error('usage: browser_check.cjs <weekId> <outDir> [--shots id1,id2] [--quiz "sectionId|prompt text|answerIndex"]')
  process.exit(2)
}
const opt = (name) => {
  const i = rest.indexOf(name)
  return i >= 0 ? rest[i + 1] : undefined
}
const shots = (opt('--shots') || '').split(',').filter(Boolean)
const quiz = opt('--quiz')
const port = 5179
const base = `http://localhost:${port}`
fs.mkdirSync(outDir, { recursive: true })

;(async () => {
  const server = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true })
  const problems = []
  const b = await chromium.launch()
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } })
    const errs = []
    p.on('pageerror', (e) => errs.push(e.message))
    p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
    p.on('response', (r) => r.status() >= 400 && errs.push(`HTTP ${r.status()} ${r.url()}`))
    for (let i = 0; i < 60; i++) {
      try {
        await p.goto(`${base}/week/${weekId}`)
        break
      } catch {
        await p.waitForTimeout(500)
      }
    }
    await p.waitForSelector('section[id]', { timeout: 15000 })
    await p.waitForTimeout(1000)
    for (const img of await p.locator('img').all()) await img.scrollIntoViewIfNeeded()
    await p.waitForTimeout(800)
    const sections = await p.locator('section[id]').count()
    const figures = await p.locator('figure').count()
    const quick = (await p.locator('input[type=radio]').count()) / 3
    console.log(`sections: ${sections} | figures: ${figures} | quick checks (3 options each): ${quick}`)
    const broken = await p.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src))
    if (broken.length) problems.push(`broken images: ${broken.join(', ')}`)
    if (quiz) {
      const [sid, text, idx] = quiz.split('|')
      const ex = p.locator(`#${sid} div`, { hasText: text }).filter({ has: p.locator('input[type=radio]') }).last()
      await ex.locator('input[type=radio]').nth(Number(idx)).check()
      await ex.getByRole('button', { name: 'Check answer' }).click()
      const fb = await ex.locator('[class*=exerciseFeedback]').innerText()
      console.log(`quiz feedback: ${fb.trim()}`)
      if (!/correct/i.test(fb) || /incorrect|not quite/i.test(fb)) problems.push(`quiz not graded correct: ${fb}`)
    }
    for (const id of shots) {
      const el = p.locator('#' + id)
      await el.scrollIntoViewIfNeeded()
      await p.waitForTimeout(300)
      const file = path.join(outDir, `${weekId}-${id}.png`)
      await el.screenshot({ path: file })
      console.log('screenshot:', file)
    }
    await p.getByRole('button', { name: 'FA' }).click()
    await p.waitForTimeout(400)
    const dir = await p.evaluate(() => document.documentElement.dir)
    console.log('FA dir:', dir)
    if (dir !== 'rtl') problems.push('Farsi is not right-to-left')
    await p.setViewportSize({ width: 390, height: 844 })
    await p.waitForTimeout(400)
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    console.log('mobile overflow:', overflow)
    if (overflow) problems.push('horizontal overflow at 390 px')
    if (errs.length) problems.push(`console/HTTP errors: ${errs.join(' | ')}`)
  } finally {
    await b.close()
    try {
      process.kill(-server.pid)
    } catch {}
  }
  if (problems.length) {
    console.log(`\n${problems.length} problem(s):\n- ${problems.join('\n- ')}`)
    process.exit(1)
  }
  console.log('\nOK: no problems found')
})()
