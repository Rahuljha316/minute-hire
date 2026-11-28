// Samples scroll-linked values on the reference (or the build) in headless Chrome.
// Usage: node scripts/measure-ref.mjs [url] [width] [height]
import puppeteer from 'puppeteer-core'
const url = process.argv[2] || 'https://hirelysaas.framer.website/'
const W = +(process.argv[3] || 1440), H = +(process.argv[4] || 900)
const isRef = url.includes('framer')
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const p = await b.newPage()
await p.setViewport({ width: W, height: H })
await p.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
await new Promise((r) => setTimeout(r, 2500))
const sel = isRef ? '[data-framer-name="Image-box"]' : '[data-hero-tilt]'
const top = await p.evaluate((s) => { const e = document.querySelector(s); return e.offsetTop + (e.offsetParent ? e.offsetParent.getBoundingClientRect().top + scrollY : 0) }, sel)
console.log('mock layout top', top)
for (const y of [0, 100, 200, 300, 400, 500, 600, 700, 800, 850, 900, 1000]) {
  await p.evaluate((y) => scrollTo(0, y), y)
  await new Promise((r) => setTimeout(r, 1500))
  const v = await p.evaluate((s) => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); return { t: e.style.transform || getComputedStyle(e).transform, top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) } }, sel)
  console.log(y, JSON.stringify(v))
}
await b.close()
