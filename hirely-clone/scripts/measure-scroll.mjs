// Samples the quote character reveal and the Key Features active item vs scroll,
// on the reference or on the build. Usage: node scripts/measure-scroll.mjs [url] [w] [h]
import puppeteer from 'puppeteer-core'
const url = process.argv[2] || 'https://hirelysaas.framer.website/'
const W = +(process.argv[3] || 1440), H = +(process.argv[4] || 900)
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const p = await b.newPage()
await p.setViewport({ width: W, height: H })
await p.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
await new Promise((r) => setTimeout(r, 2000))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// locate sections by text
const pos = await p.evaluate(() => {
  const find = (txt, tag) => [...document.querySelectorAll(tag)].find((e) => e.textContent.trim().startsWith(txt) && e.offsetParent)
  const q = find('Hirely has', 'h3')
  let sec = q; while (sec && sec.getBoundingClientRect().height < 300) sec = sec.parentElement
  const kf = find('Key Features', 'p')
  let ks = kf; while (ks && ks.getBoundingClientRect().height < 2000) ks = ks.parentElement
  return { quoteSec: Math.round(sec.getBoundingClientRect().top + scrollY), kfSec: Math.round(ks.getBoundingClientRect().top + scrollY) }
})
console.log(JSON.stringify(pos))
const qs = (y) => p.evaluate(() => {
  const h = [...document.querySelectorAll('h3')].find((e) => e.textContent.trim().startsWith('Hirely has'))
  const spans = [...h.querySelectorAll('span')].filter((s) => s.children.length === 0 && s.textContent.trim())
  const ops = spans.map((s) => +getComputedStyle(s).opacity)
  return { n: spans.length, full: ops.filter((o) => o > 0.95).length, mid: ops.filter((o) => o > 0.25 && o <= 0.95).length }
})
for (const off of [900, 750, 600, 450, 300, 150, 0, -150]) {
  await p.evaluate((y) => scrollTo(0, y), pos.quoteSec - off); await wait(1200)
  console.log('quote top@', off, JSON.stringify(await qs()))
}
// back up: reversal
await p.evaluate((y) => scrollTo(0, y), pos.quoteSec - 900); await wait(1200)
console.log('quote reversed', JSON.stringify(await qs()))
const kf = () => p.evaluate(() => {
  const titles = ['Seamless workflows', 'Unified HR', 'Modern HR, Built']
  return titles.map((t) => { const h = [...document.querySelectorAll('h5,h4,h3,p')].find((e) => e.textContent.trim().startsWith(t) && e.offsetParent); let li = h; for (let i = 0; i < 6 && li; i++) { if (Math.round(li.getBoundingClientRect().height) >= 55 && li.getBoundingClientRect().width > 300) break; li = li.parentElement } return Math.round(li.getBoundingClientRect().height) })
})
for (let off = 0; off <= 2400; off += 100) {
  await p.evaluate((y) => scrollTo(0, y), pos.kfSec + off); await wait(700)
  console.log('kf off', off, JSON.stringify(await kf()))
}
await b.close()
