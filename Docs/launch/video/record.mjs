// Records the launch video: drives the real app (demo data) inside stage.html.
// Needs the app running with mocks (cd frontend && npx vite --port 5199), Chrome,
// ffmpeg, and puppeteer-core:
//   NODE_PATH=<dir with puppeteer-core>/node_modules node record.mjs
// Captures Chrome's frames to frames/, then encodes ticket-doctor-launch.mp4 (H.264, 30 fps).
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const puppeteer = createRequire(import.meta.url)('puppeteer-core')
const here = import.meta.dirname
const pub = resolve(here, '../../../frontend/public')
const APP = 'http://localhost:5199'

// Served from the app's own address while recording, so the stage can drive the app.
copyFileSync(`${here}/stage.html`, `${pub}/__stage.html`)
copyFileSync(`${here}/../screens/record-live.png`, `${pub}/__record-live.png`)
const cleanup = () => { rmSync(`${pub}/__stage.html`, { force: true }); rmSync(`${pub}/__record-live.png`, { force: true }) }

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 })
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }])
  await page.goto(`${APP}/__stage.html`, { waitUntil: 'load' })

  // Behind the title card: load the app, put a 4-leg demo ticket in, reload so the app picks it up.
  const app = async () => (await page.$('#app')).contentFrame()
  const loadApp = async (path) => {
    await page.evaluate((p) => { document.getElementById('app').src = p }, path)
    await wait(3000)
  }
  await loadApp('/')
  await (await app()).evaluate(async () => {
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
  await loadApp('/t/demoSettledTicket00001') // warm up: its code loads on first visit
  await loadApp('/ticket')

  // In-app navigation without a reload (React Router listens to popstate).
  const nav = async (path) => {
    await (await app()).evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')) }, path)
    await wait(1200)
  }
  const scrollTo = async (text, offset = 14) => {
    await (await app()).evaluate((text, offset) => {
      const hits = [...document.querySelectorAll('body *')].filter((e) => e.textContent.includes(text))
      const smallest = hits.sort((a, b) => a.textContent.length - b.textContent.length)[0]
      const el = smallest.closest('article, section') ?? smallest
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' })
    }, text, offset)
    await wait(1200)
  }
  const scrollTop = async () => { await (await app()).evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await wait(1000) }
  const tap = async (label, within) => {
    // Same origin, so the app frame can call the stage's tap() on its own element.
    await (await app()).evaluate(async (label, within) => {
      const root = within ? [...document.querySelectorAll('article')].find((a) => a.textContent.includes(within)) : document
      const el = [...root.querySelectorAll('button, a')].find((b) => b.textContent.trim() === label)
      if (!el) throw new Error(`No button "${label}"`)
      await window.parent.stage.tap(el)
    }, label, within)
  }
  const waitForText = async (text) => {
    for (let i = 0; i < 40; i++) {
      if (await (await app()).evaluate((t) => document.body.innerText.includes(t), text)) return
      await wait(250)
    }
    throw new Error(`"${text}" never appeared`)
  }
  const caption = (...a) => page.evaluate((a) => window.stage.caption(...a), a)

  // Record: Chrome sends a frame whenever the screen changes, with its timestamp.
  const frames = `${here}/frames`
  rmSync(frames, { recursive: true, force: true }); mkdirSync(frames)
  const cdp = await page.createCDPSession()
  const shots = []
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = `f${String(shots.length).padStart(5, '0')}.jpg`
    writeFileSync(`${frames}/${file}`, Buffer.from(data, 'base64'))
    shots.push({ file, t: metadata.timestamp })
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080 })

  await wait(2800) // title card
  await caption('1 · Add your ticket', 'Your bet slip, game by game', 'Pick the matches and markets you are thinking of betting on.')
  await page.evaluate(() => window.stage.card('cardTitle', false))
  await wait(2600)
  await (await app()).evaluate(() => window.scrollTo({ top: 260, behavior: 'smooth' }))
  await wait(1400)
  await tap('Analyse ticket')
  await waitForText('Your ticket, checked')
  await wait(800)

  await caption('2 · Check', 'See the real chance your ticket wins', 'Every leg gets a Low, Medium or High risk rating, and the weakest leg is called out.', 'Estimates from past results, not guarantees.')
  await wait(4200)
  await scrollTo('Chelsea v Man City')
  await caption('3 · Swap', 'Swap a risky pick for a better-supported one', 'Up to two markets in the same match, with the numbers behind them. You decide.')
  await wait(3000)
  await tap('Swap', 'Chelsea v Man City')
  await wait(1800)
  await scrollTop()
  await wait(2600)
  await caption('4 · Save & follow up', 'After the games, see how your picks did', 'Save it to a private link, no account. Then see your ticket as picked, next to it with your swaps.', 'Sample ticket.')
  await wait(900)
  await tap('Save ticket')
  await wait(2000)
  await nav('/t/demoSettledTicket00001')
  await waitForText('How your ticket did')
  await wait(3800)

  await caption('Honest by design', 'Every suggestion published, won or lost', 'Nothing is removed, including the misses.', 'Live track record, 2 Dec 2026. Small sample so far.')
  await page.evaluate(() => window.stage.still('/__record-live.png'))
  await wait(5000)

  await page.evaluate(() => window.stage.card('cardEnd', true))
  await wait(4200)
  await cdp.send('Page.stopScreencast')
  const end = Date.now() / 1000

  // Each frame lasts until the next one; ffmpeg turns that into steady 30 fps H.264.
  const list = shots.map((s, i) => `file '${s.file}'\nduration ${Math.min((shots[i + 1]?.t ?? end) - s.t, i === shots.length - 1 ? 4 : Infinity).toFixed(4)}`)
  writeFileSync(`${frames}/list.txt`, list.join('\n') + `\nfile '${shots.at(-1).file}'\n`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${frames}/list.txt`,
    '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-movflags', '+faststart',
    `${here}/ticket-doctor-launch.mp4`])
  rmSync(frames, { recursive: true, force: true })
  console.log(`recorded ${shots.length} frames -> ticket-doctor-launch.mp4`)
} finally {
  await browser.close()
  cleanup()
}
