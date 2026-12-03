// Renders the Product Hunt media into producthunt/. Needs puppeteer-core and Chrome:
//   python3 gallery.py && NODE_PATH=<dir with puppeteer-core>/node_modules node render.mjs
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const puppeteer = createRequire(import.meta.url)('puppeteer-core')
const here = resolve(import.meta.dirname)
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] })
const page = await browser.newPage()
async function render(name, width, height, scale, type) {
  await page.setViewport({ width, height, deviceScaleFactor: scale })
  await page.goto(pathToFileURL(`${here}/${name}.html`).href, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  const path = `${here}/producthunt/${name}.${type}`
  await page.screenshot({ path, type, ...(type === 'jpeg' ? { quality: 90 } : {}) })
  console.log(path)
}
for (let i = 1; i <= 5; i++) await render(`slide-${i}`, 1270, 760, 2, 'jpeg')
await render('thumbnail', 240, 240, 1, 'png')
await browser.close()
