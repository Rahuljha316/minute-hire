import { useCallback, useEffect, useRef } from 'react'
import { useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'
import { interp } from '../ui/motion'

const QUOTE = 'Hirely has redefined the way I manage recruitment, employee engagement, and HR workflows.'

// Characters at full opacity vs. d = (viewport height − section top), measured on
// the reference at 1440×900, 1440×730, 1024×768 and 390×844 (REFERENCE.md Build notes, Stage 1.2).
// Each character flips 0.2 -> 1 on its own with a short fade; scrolling back reverses it.
const REVEAL: [number, number][] = [[120, 0], [150, 5], [300, 25], [450, 61], [525, 72], [600, 77]]

export function Author() {
  const words = QUOTE.split(' ')
  const total = QUOTE.replace(/ /g, '').length
  const section = useRef<HTMLElement>(null)
  const quote = useRef<HTMLHeadingElement>(null)
  const reduce = useReducedMotion()
  const { scrollY } = useScroll()

  const update = useCallback(() => {
    const s = section.current, q = quote.current
    if (!s || !q) return
    const d = window.innerHeight - s.getBoundingClientRect().top
    const n = reduce ? total : Math.round((interp(d, REVEAL) / 77) * total)
    q.querySelectorAll<HTMLElement>('.q-char').forEach((c, i) => {
      c.style.opacity = i < n ? '1' : ''
    })
  }, [reduce, total])

  useMotionValueEvent(scrollY, 'change', update)
  useEffect(() => {
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [update])

  return (
    <section ref={section} className="relative overflow-hidden bg-white pb-[60px] pt-10 md:py-[50px] lg:py-[60px]">
      <img src={A.authorBg} alt="" width={1440} height={402} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      <div className="container-x relative flex flex-col items-center text-center">
        <Reveal scale={0.5}><img src={A.quote} alt="" width={55} height={42} /></Reveal>
        {/* One span per character. Unrevealed characters sit at opacity 0.2. Words are kept unbreakable. */}
        <h3 ref={quote} className="mt-4 font-quote text-[26px] font-medium leading-[1.2] tracking-[-0.78px] md:mt-5 md:max-w-[700px] md:text-[30px] md:tracking-[-0.9px] lg:mt-[26px] lg:max-w-[730px] lg:text-[36px] lg:tracking-[-1.08px]" aria-label={QUOTE}>
          {words.map((w, wi) => (
            <span key={wi}>
              <span className="inline-block whitespace-nowrap" aria-hidden>
                {[...w].map((c, ci) => (
                  <span key={ci} className="q-char opacity-20 transition-opacity duration-200 ease-out">{c}</span>
                ))}
              </span>
              {wi < words.length - 1 && ' '}
            </span>
          ))}
        </h3>
        <Reveal scale={0.5} className="mt-5 md:mt-10 lg:mt-[61px]">
          <div className="flex items-center gap-7">
            <img src={A.attractsAuthor} alt="attracts" width={114} height={20} />
            <span className="h-[45px] w-px bg-white" />
            <div className="text-left">
              <p className="font-bold">Leo Geidt</p>
              <p className="text-body">Founder</p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
