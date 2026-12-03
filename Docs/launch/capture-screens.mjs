// Captures the phone screens in screens/ that the gallery (gallery.py) and the
// video (video/record.mjs) use. Needs Chrome, puppeteer-core, and the app
// running with demo data (cd frontend && npx vite --port 5199):
//   NODE_PATH=<dir with puppeteer-core>/node_modules node capture-screens.mjs
// Every screen uses the demo data except record-live.png, which is the live
// Record page: real numbers, so recapture it before reusing the media.
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const puppeteer = createRequire(import.meta.url)('puppeteer-core')
const here = import.meta.dirname
const DEV = 'http://localhost:5199'
const LIVE = 'https://ticket-doctor.vercel.app'

mkdirSync(`${here}/screens`, { recursive: true })
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }])
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const go = async (url) => { await page.goto(url, { waitUntil: 'networkidle0', timeout: 90000 }); await wait(1500) }
// Scrolls so the card holding `text` sits `offset` px from the top.
async function scrollToText(text, offset) {
  await page.evaluate((text, offset) => {
    const hits = [...document.querySelectorAll('body *')].filter((e) => e.textContent.includes(text))
    const smallest = hits.sort((a, b) => a.textContent.length - b.textContent.length)[0]
    const el = smallest.closest('article, section') ?? smallest
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - offset)
  }, text, offset)
  await wait(600)
}
const snap = async (name) => { await page.screenshot({ path: `${here}/screens/${name}.png` }); console.log('ok', name) }

// A 4-leg demo ticket, as the builder would store it.
await go(DEV + '/')
await page.evaluate(async () => {
  const list = await (await fetch('/api/leagues')).json()
  const fx = []
  for (const l of list.slice(0, 3)) {
    const r = await (await fetch(`/api/leagues/${l.id}/fixtures`)).json()
    fx.push(...(Array.isArray(r) ? r : r.fixtures ?? r.items))
  }
  const markets = ['HOME_WIN', 'OVER_2_5', 'BTTS_YES', 'AWAY_WIN']
  const legs = fx.slice(0, 4).map((f, i) => ({ fixture: f, market: markets[i], odds: [1.65, 2.1, 1.8, 3.4][i] }))
  sessionStorage.setItem('td.ticket', JSON.stringify({ ticketId: crypto.randomUUID(), origin: 'manual', legs, swaps: [], baseline: null }))
})
await go(DEV + '/ticket/analysis'); await snap('analysis-top')
await scrollToText('Chelsea v Man City', 14); await snap('analysis-swaps')
await go(DEV + '/t/demoSettledTicket00001'); await snap('saved')
await go(LIVE + '/results'); await scrollToText('Picks we offered a swap for', 90); await snap('record-live')
await browser.close()
