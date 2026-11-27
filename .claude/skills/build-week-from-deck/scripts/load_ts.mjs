// Load a TypeScript content module (src/content/...) from Node, using the repo's own Vite to transform it.
// Content files import each other without extensions, so plain `node` cannot load them.
// Usage (from another script): const mod = await loadTs('src/content/weeks/week-07.ts')
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'vite'

export async function loadTs(modulePath) {
  const abs = path.resolve(modulePath)
  if (!fs.existsSync(abs)) throw new Error(`No such module: ${abs}`)
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' })
  try {
    return await server.ssrLoadModule(abs)
  } finally {
    await server.close()
  }
}
