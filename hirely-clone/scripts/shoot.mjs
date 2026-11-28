// Full-page + per-section screenshots of the local build at the reference widths.
// Usage: node scripts/shoot.mjs [url] [outDir] [widths comma-separated]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const url = process.argv[2] || 'http://localhost:5173/'
const out = process.argv[3] || 'reference/build-1.1'
const widths = (process.argv[4] || '1440,1024,768,390').split(',').map(Number)
const names = ['02-hero', '03-benefits', '04-features', '05-author', '06-app', '07-brand', '08-feature', '09-faq', '10-cta', '12-footer']

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
})
for (const w of widths) {
  const page = await browser.newPage()
  await page.setViewport({ width: w, height: 900, deviceScaleFactor: 1 })
  await page.goto(url, { waitUntil: 'networkidle0' })
  await page.evaluate(() => document.fonts.ready)
  const info = await page.evaluate(() => ({
    docH: document.documentElement.scrollHeight,
    sections: [...document.querySelectorAll('main > section, footer')].map((s) => {
      const r = s.getBoundingClientRect()
      return Math.round(r.top + scrollY) + '+' + Math.round(r.height)
    }),
  }))
  console.log(w, JSON.stringify(info))
  mkdirSync(`${out}/${w}`, { recursive: true })
  await page.screenshot({ path: `${out}/${w}/00-fullpage.png`, fullPage: true })
  const els = await page.$$('main > section, footer')
  for (let i = 0; i < els.length; i++) {
    await els[i].screenshot({ path: `${out}/${w}/${names[i]}.png` })
  }
  await page.screenshot({ path: `${out}/${w}/01-navbar.png`, clip: { x: 0, y: 0, width: w, height: 90 } })
  await page.close()
}
await browser.close()
