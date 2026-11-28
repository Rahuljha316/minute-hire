// Headless Chrome screenshots of the local build (and the reference, for motion checks).
//
//   node scripts/shoot.mjs [full] [outDir] [widths]   full-page + per-section shots with motion
//                                                     settled (default out: reference/build-1.2)
//   node scripts/shoot.mjs motion [outDir]            reference vs build side by side at fixed scroll
//                                                     positions (hero tilt, quote reveal, Key Features)
//                                                     plus a button mid-hover (default out: reference/build-1.2/motion)
//   node scripts/shoot.mjs widths [outDir] [widths]   reference vs build full pages at in-between widths, with
//                                                     doc heights, overflow and line-count differences
//                                                     (default out: reference/build-1.3/widths)
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'

const BUILD = process.env.BUILD_URL || 'http://localhost:5173/'
const REF = 'https://hirelysaas.framer.website/'
const mode = ['motion', 'widths'].includes(process.argv[2]) ? process.argv[2] : 'full'
const argOff = ['motion', 'full', 'widths'].includes(process.argv[2]) ? 1 : 0
const names = ['02-hero', '03-benefits', '04-features', '05-author', '06-app', '07-brand', '08-feature', '09-faq', '10-cta', '12-footer']
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
})

async function open(url, w, h) {
  const page = await browser.newPage()
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 })
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  await wait(1500)
  return page
}

// Scroll through the whole page so every entrance animation has played, then return to the top.
async function settle(page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < h; y += 400) {
    await page.evaluate((y) => scrollTo(0, y), y)
    await wait(120)
  }
  await page.evaluate(() => scrollTo(0, 0))
  await wait(1800)
}

if (mode === 'full') {
  const out = process.argv[2 + argOff] || 'reference/build-1.2'
  const widths = (process.argv[3 + argOff] || '1440,1024,768,390').split(',').map(Number)
  for (const w of widths) {
    const page = await open(BUILD, w, 900)
    await settle(page)
    const info = await page.evaluate(() => ({
      docH: document.documentElement.scrollHeight,
      sections: [...document.querySelectorAll('main > section, footer')].map((s) => {
        const r = s.getBoundingClientRect()
        return Math.round(r.top + scrollY) + '+' + Math.round(r.height)
      }),
    }))
    console.log(w, JSON.stringify(info))
    mkdirSync(`${out}/${w}`, { recursive: true })
    // A full-page capture resizes the viewport to the document height, which would
    // re-run the scroll-driven effects (KF switch, quote) mid-capture. Pin the height
    // they read to the real viewport so the shot shows the scroll-0 state, like the
    // reference full-page shots.
    await page.evaluate(() => Object.defineProperty(window, 'innerHeight', { get: () => 900, configurable: true }))
    // Puppeteer also resizes the viewport to 1x1 for a moment, which briefly switches to the
    // phone layout; turn transitions off so the shot doesn't catch the switch back.
    await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important}' })
    await page.screenshot({ path: `${out}/${w}/00-fullpage.png`, fullPage: true })
    const els = await page.$$('main > section, footer')
    for (let i = 0; i < els.length; i++) await els[i].screenshot({ path: `${out}/${w}/${names[i]}.png` })
    await page.screenshot({ path: `${out}/${w}/01-navbar.png`, clip: { x: 0, y: 0, width: w, height: 90 } })
    await page.close()
  }
} else if (mode === 'widths') {
  // Reference vs build at in-between widths: document height, horizontal overflow, and
  // every heading/paragraph/link whose line count differs (matched by text).
  const out = process.argv[2 + argOff] || 'reference/build-1.3/widths'
  const widths = (process.argv[3 + argOff] || '360,414,809,810,1199,1200,1280,1920').split(',').map(Number)
  const scan = (page) => page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const lines = {}
    for (const el of document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,a,button,label')) {
      const r = el.getBoundingClientRect()
      if (!r.width || !el.offsetParent || getComputedStyle(el).visibility === 'hidden') continue
      if (el.querySelector('h1,h2,h3,h4,h5,h6,p,div')) continue
      const key = el.textContent.replace(/\s+/g, ' ').trim()
      if (key.length < 3 || key in lines) continue
      // Line count from the text nodes' own boxes (ignores decorative spans), counting the
      // first copy only when a label is doubled for a hover roll.
      let tops = []
      const count = (skipHidden) => {
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        if (!n.textContent.trim() || (skipHidden && n.parentElement.closest('[aria-hidden="true"]'))) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        for (const rc of range.getClientRects()) if (rc.width > 1 && !tops.some((t) => Math.abs(t - rc.top) < rc.height / 2)) tops.push(rc.top)
      }
      }
      count(true)
      if (!tops.length) count(false) // all text is aria-hidden (e.g. the per-character quote)
      lines[key] = tops.length
    }
    const wide = [...document.querySelectorAll('body *')].filter((e) => {
      const r = e.getBoundingClientRect()
      return r.width && r.right > vw + 1 && !e.closest('.marquee-mask, [aria-hidden="true"], [inert]')
    }).slice(0, 5).map((e) => `${e.tagName}.${String(e.className).slice(0, 40)} right=${Math.round(e.getBoundingClientRect().right)}`)
    return { docH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth, vw, lines, wide }
  })
  for (const w of widths) {
    mkdirSync(`${out}/${w}`, { recursive: true })
    const res = {}
    for (const [k, url] of [['ref', REF], ['build', BUILD]]) {
      const page = await open(url, w, 900)
      await settle(page)
      res[k] = await scan(page)
      await page.evaluate(() => Object.defineProperty(window, 'innerHeight', { get: () => 900, configurable: true }))
      await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important}' })
      await page.screenshot({ path: `${out}/${w}/${k}.png`, fullPage: true })
      await page.close()
    }
    const diffs = Object.keys(res.build.lines).filter((t) => res.ref.lines[t] && res.build.lines[t] && res.ref.lines[t] !== res.build.lines[t])
      .map((t) => `  ${t.slice(0, 60)}: ref ${res.ref.lines[t]} build ${res.build.lines[t]}`)
    console.log(`${w}: docH ref ${res.ref.docH} build ${res.build.docH} | scrollW build ${res.build.scrollW}/${res.build.vw} ref ${res.ref.scrollW}/${res.ref.vw}`)
    if (res.build.wide.length) console.log('  overflow:', res.build.wide.join('; '))
    if (diffs.length) console.log(diffs.join('\n'))
  }
} else {
  const out = process.argv[2 + argOff] || 'reference/build-1.2/motion'
  mkdirSync(out, { recursive: true })
  const W = 1440, H = 900

  // Section tops located by text, so the same code works on both sites.
  const tops = (page) => page.evaluate(() => {
    const up = (el, minH) => { while (el && el.getBoundingClientRect().height < minH) el = el.parentElement; return el }
    const q = [...document.querySelectorAll('h3')].find((e) => e.textContent.trim().startsWith('Hirely has') && e.offsetParent)
    const k = [...document.querySelectorAll('p')].find((e) => e.textContent.trim() === 'Key Features' && e.offsetParent)
    const top = (el) => Math.round(el.getBoundingClientRect().top + scrollY)
    return { quote: top(q.closest('section') || up(q, 300)), kf: top(k.closest('section') || up(k, 3000)) }
  })
  const probe = (page) => page.evaluate(() => {
    const m = document.querySelector('[data-hero-tilt], [data-framer-name="Image-box"]')
    const deg = (m.style.transform.match(/rotateX\(([-\d.]+)deg\)/) || [, '0'])[1]
    const h = [...document.querySelectorAll('h3')].find((e) => e.textContent.trim().startsWith('Hirely has') && e.offsetParent)
    const chars = [...h.querySelectorAll('span')].filter((s) => !s.children.length && s.textContent.trim())
    const full = chars.filter((s) => +getComputedStyle(s).opacity > 0.95).length
    return { tilt: (+deg).toFixed(1), quote: `${full}/${chars.length}` }
  })

  const ref = await open(REF, W, H)
  const build = await open(BUILD, W, H)
  const t = { ref: await tops(ref), build: await tops(build) }
  console.log('section tops', JSON.stringify(t))

  const shots = [
    ...[0, 300, 600, 850].map((y) => ({ name: `hero-tilt-${y}`, y: () => y })),
    // quote section top at viewport y = H - d
    ...[150, 300, 450, 600].map((d) => ({ name: `quote-d${d}`, y: (k) => t[k].quote - (H - d) })),
    // Key Features section offsets: before switch 1, after switch 1, after switch 2, cards stacked
    ...[500, 700, 1100, 1500].map((o) => ({ name: `kf-${o}`, y: (k) => t[k].kf + o })),
  ]
  for (const s of shots) {
    const bufs = {}
    const vals = {}
    for (const [k, page] of [['ref', ref], ['build', build]]) {
      await page.bringToFront()
      await page.evaluate((y) => scrollTo(0, y), s.y(k))
      await wait(1600)
      vals[k] = await probe(page)
      bufs[k] = (await page.screenshot({ encoding: 'base64' }))
    }
    // side by side: reference left, build right
    const cmp = await browser.newPage()
    await cmp.setViewport({ width: W, height: Math.round(H / 2) + 30 })
    await cmp.setContent(`<body style="margin:0;display:flex;font:14px sans-serif;background:#ccc">
      ${['ref', 'build'].map((k) => `<div style="width:50%;position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${bufs[k]}"><div style="padding:6px">${k} · ${s.name} · tilt ${vals[k].tilt}° · quote ${vals[k].quote}</div></div>`).join('')}</body>`)
    await cmp.screenshot({ path: `${out}/${s.name}.png` })
    await cmp.close()
    console.log(s.name, 'ref', JSON.stringify(vals.ref), 'build', JSON.stringify(vals.build))
  }

  // Button mid-hover (~200ms into the 400ms transition) and fully hovered.
  await build.bringToFront()
  await build.evaluate(() => scrollTo(0, 0))
  await wait(1500)
  const btn = await build.evaluateHandle(() => [...document.querySelectorAll('a')].find((a) => a.textContent.includes('Try Hirely') && !a.textContent.includes('free') && a.getBoundingClientRect().top > 0))
  await btn.evaluate((a) => a.scrollIntoView({ block: 'center' }))
  await wait(1600)
  const box = await btn.boundingBox()
  const sy = await build.evaluate(() => scrollY) // clip is in document coordinates
  const clip = { x: box.x - 20, y: box.y + sy - 20, width: box.width + 40, height: box.height + 40 }
  await build.screenshot({ path: `${out}/button-0-rest.png`, clip })
  await build.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  // Freeze every hover transition exactly 200ms in (half of the 400ms), so the frame
  // doesn't depend on screenshot latency.
  await build.evaluate(() => document.getAnimations().forEach((an) => { if (an instanceof CSSTransition) { an.pause(); an.currentTime = 200 } }))
  await build.screenshot({ path: `${out}/button-1-mid-hover.png`, clip })
  await build.evaluate(() => document.getAnimations().forEach((an) => an.play()))
  await wait(500)
  await build.screenshot({ path: `${out}/button-2-hovered.png`, clip })
  writeFileSync(`${out}/README.txt`, 'Left: reference, right: build, 1440x900 viewport. Generated by scripts/shoot.mjs motion.\n')
}
await browser.close()
