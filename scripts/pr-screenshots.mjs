// Screenshots `/`, `/models` and `/c/<id>` from a running `vite preview` (CI only).
// Usage: node scripts/pr-screenshots.mjs <baseUrl> <outDir> [conceptId ...]
import { mkdirSync } from 'node:fs'
import process from 'node:process'
import { chromium } from 'playwright'

const [base, out, ...ids] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const pages = [
  ['home', '/'],
  ['models', '/models'],
  ...ids.map((id) => [`concept-${id}`, `/c/${id}`]),
]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
for (const [name, path] of pages) {
  await page.goto(base + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/${name}.png` })
  globalThis.console.log(`shot ${name} ${path}`)
}
await browser.close()
