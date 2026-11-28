// Resizes a source image to the given widths and encodes WebP, using headless Chrome's
// canvas encoder (no image libraries needed).
//   node scripts/optimize-images.mjs <src> <outBase> <quality 0-1> <width,width,...>
//   -> <outBase>-<width>.webp for each width
// Used in Stage 1.3 for the CTA background (5120px PNG) and the hero mockup (4244px WebP).
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync } from 'node:fs'

const [src, outBase, q, widths] = process.argv.slice(2)
const mime = src.endsWith('.png') ? 'image/png' : src.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const page = await browser.newPage()
await page.setContent('<body></body>')
for (const w of widths.split(',').map(Number)) {
  const url = await page.evaluate(async (data, w, q) => {
    const img = new Image()
    img.src = data
    await img.decode()
    const h = Math.round((img.naturalHeight * w) / img.naturalWidth)
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, w, h)
    return c.toDataURL('image/webp', q)
  }, `data:${mime};base64,${readFileSync(src).toString('base64')}`, w, +q)
  const buf = Buffer.from(url.split(',')[1], 'base64')
  writeFileSync(`${outBase}-${w}.webp`, buf)
  console.log(`${outBase}-${w}.webp`, Math.round(buf.length / 1024) + 'KB')
}
await browser.close()
