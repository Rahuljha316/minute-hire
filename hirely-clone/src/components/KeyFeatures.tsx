import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useMotionValueEvent, useScroll } from 'framer-motion'
import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'
import { Button } from '../ui/Button'
import { useMediaQuery } from '../ui/motion'

const items = [
  {
    title: 'Seamless workflows with Hirely',
    text: 'Seamless Integration Across All HR Processes From recruitment to employee engagement, Hirely integrates all your HR processes into one platform.',
  },
  { title: 'Unified HR Operations, Simplified', text: 'Manage hiring, onboarding, payroll, and performance in one streamlined platform.' },
  { title: 'Modern HR, Built for Growing Teams', text: 'Scale your people operations with flexible tools designed to adapt as your company grows.' },
]

// Desktop/tablet image cards. As on the reference, the card stack is sticky at top 120
// (together with the left column) and the cards are absolutely positioned; each
// switch slides the next card up over the previous one with a transform.
// The first card is at least 589 / 621px tall and stretches to the left column's height
// on tablet (644px at 810, where the heading wraps to three lines; not on desktop); the others are 557px.
const cards = [
  { src: A.feat1, set: A.feat1Set, fit: 'object-cover', min: [589, 621] },
  { src: A.feat2, fit: 'object-contain', min: [557, 557] },
  { src: A.feat3, fit: 'object-contain', min: [557, 557] },
]
// Card translateY per active item, measured on the reference (same at 1440 and 1024).
const CARD_Y = [
  [0, 750, 1500],
  [0, 0, 601],
  [0, 0, 0],
]
// Description widths: only the first item's text is 486px wide on the reference.
const DESC_W = ['md:max-w-[486px]', 'md:max-w-[400px]', 'md:max-w-[400px]']

// Active item switches when these section offsets cross the viewport centre
// (measured on the reference at 1440×900, 1440×730 and 1024×768; see Build notes).
const SWITCH = { lg: [1080, 1478], md: [1044, 1434] }
// Item heights on tablet/desktop: active (per item, measured) or 61px; 10px gap.
const ACTIVE_H = [152, 144, 152]
const ITEM_H = 61
const GAP = 10

export function KeyFeatures() {
  const [active, setActive] = useState(0)
  const section = useRef<HTMLElement>(null)
  const left = useRef<HTMLDivElement>(null)
  const [leftH, setLeftH] = useState(0)
  useEffect(() => {
    const el = left.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setLeftH(Math.round(el.getBoundingClientRect().height)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const isLg = useMediaQuery('(min-width: 1200px)')
  // The right column is 2500px plus the first card, as on the reference (3089 / 3121 at 589 / 621).
  const card1H = isLg ? cards[0].min[1] : Math.max(cards[0].min[0], leftH)
  const { scrollY } = useScroll()

  const update = useCallback(() => {
    const s = section.current
    if (!s) return
    const w = window.innerWidth
    if (w < 810) return setActive(0)
    const [a, b] = w >= 1200 ? SWITCH.lg : SWITCH.md
    const line = window.innerHeight / 2 - s.getBoundingClientRect().top
    setActive(line >= b ? 2 : line >= a ? 1 : 0)
  }, [])
  useMotionValueEvent(scrollY, 'change', update)
  useEffect(() => {
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [update])

  // Tablet/desktop: items are absolutely positioned and moved with translateY,
  // so the switch only animates transform and opacity.
  let y = 0
  const tops = items.map((_, i) => {
    const t = y
    y += (i === active ? ACTIVE_H[i] : ITEM_H) + GAP
    return t
  })
  const listH = ACTIVE_H[0] + 2 * (ITEM_H + GAP)

  return (
    <section ref={section} id="features" className="scroll-mt-[75px] lg:scroll-mt-[84px] bg-white py-[60px] md:py-[50px] lg:py-[60px]">
      <div className="mx-auto flex w-full max-w-features flex-col gap-6 px-[15px] md:flex-row md:justify-between md:gap-[30px]">
        {/* Left column (sticky on tablet/desktop) */}
        <div ref={left} className="flex flex-col md:sticky md:top-[120px] md:w-[calc(50%-15px)] md:self-start lg:w-[calc(50%-30px)] lg:max-w-[604px]">
          <Reveal y={60}><p className="eyebrow">Key Features</p></Reveal>
          <Reveal y={60} delay={0.1} className="mt-4"><h2 className="h2">Hirely to match your HR and payroll needs.</h2></Reveal>
          <Reveal y={60} delay={0.2} className="mt-5 md:mt-4 lg:mt-5"><p className="text-body">Concepts to fit your HR management app</p></Reveal>
          <Reveal y={60} delay={0.3} className="mt-5 md:mt-[23px] lg:mt-[30px]"><Button label="Try Hirely" /></Reveal>

          <ul className="mt-10 flex flex-col gap-[10px] md:relative md:block md:h-[var(--kf-list)]" style={{ '--kf-list': `${listH}px` } as CSSProperties}>
            {items.map((it, i) => {
              const on = i === active
              const last = i === items.length - 1
              return (
                <li
                  key={it.title}
                  style={{ '--kf-y': `${tops[i]}px`, '--kf-h': `${ACTIVE_H[i]}px` } as CSSProperties}
                  className={`relative rounded-card px-5 ${on ? 'pb-[10px] pt-8' : `pt-[22px] ${last ? 'pb-[22px]' : 'pb-[10px]'}`} md:absolute md:inset-x-0 md:top-0 md:pl-6 md:pr-0 md:pb-0 md:pt-6 md:transition-transform md:duration-[350ms] md:ease-out md:[transform:translateY(var(--kf-y))]`}
                >
                  <div className={`absolute inset-0 rounded-card bg-surface transition-opacity duration-[350ms] ease-out md:bottom-auto md:h-[var(--kf-h)] ${on ? 'opacity-100' : 'opacity-0'}`} />
                  <div className="relative flex flex-col gap-[10px] md:gap-3">
                    <h3 className="text-[18px] font-bold leading-[1.4]">{it.title}</h3>
                    <p className={`text-body ${DESC_W[i]} md:transition-opacity md:duration-[350ms] md:ease-out ${on ? 'md:opacity-100' : 'hidden md:block md:opacity-0'}`} aria-hidden={!on}>{it.text}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        {/* Phone: a single image card (the active one) */}
        <div className="mt-[6px] rounded-card bg-surface p-[30px] md:hidden">
          <img src={cards[active].src} srcSet={cards[active].set} sizes="calc(100vw - 90px)" alt="" width={415} height={441} loading="lazy" className="aspect-[415/441] h-auto w-full object-cover" />
        </div>

        {/* Tablet/desktop: the column keeps the section's scroll length; the stack inside is sticky. */}
        <div className="hidden md:block md:w-[calc(50%-15px)] lg:w-[calc(50%-30px)]" style={{ height: 2500 + card1H }}>
          <div className="sticky top-[120px]">
            {cards.map((c, i) => (
              <div
                key={i}
                style={{ transform: `translateY(${CARD_Y[active][i]}px)`, height: i === 0 ? card1H : c.min[isLg ? 1 : 0] }}
                className="absolute inset-x-0 top-0 flex items-center justify-center rounded-card bg-surface p-[30px] transition-transform duration-[800ms] ease-[cubic-bezier(0.16,1,0.3,1)] lg:px-[100px] lg:py-16"
              >
                {/* 415:441 box as wide as the card allows (max 429px on tablet), as on the reference */}
                <img src={c.src} srcSet={c.set} sizes="(min-width: 810px) 429px, calc(100vw - 90px)" alt="" width={415} height={441} loading="lazy" className={`aspect-[415/441] h-auto w-full md:max-w-[429px] ${c.fit}`} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
