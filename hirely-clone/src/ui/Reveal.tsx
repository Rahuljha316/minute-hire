import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { EASE_OUT } from './motion'

// Entrance animation (REFERENCE.md §4): opacity 0 -> 1 with translateY(y) -> 0
// (or scale -> 1), ~1.2s soft ease-out, once per element, `delay` for the stagger.
//
// Safety: with reduced motion, or without IntersectionObserver, children render
// in their final state. A single shared scroll check also reveals anything whose
// top is already above the viewport bottom, so content never stays hidden if the
// observer misfires (for example after a jump to an anchor).
export type RevealProps = {
  children: ReactNode
  y?: number
  scale?: number
  delay?: number
  duration?: number
  className?: string
  as?: 'div' | 'span' | 'li' | 'p'
}

const pending = new Map<Element, () => void>()
let timer = 0
function sweep() {
  const vh = window.innerHeight
  pending.forEach((show, el) => {
    if (el.getBoundingClientRect().top < vh) show()
  })
}
function schedule() {
  clearTimeout(timer)
  timer = window.setTimeout(sweep, 150)
}
if (typeof window !== 'undefined') {
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  window.addEventListener('load', () => setTimeout(sweep, 1500))
}

const canObserve = typeof window !== 'undefined' && 'IntersectionObserver' in window
const tags = { div: motion.div, span: motion.span, li: motion.li, p: motion.p }

export function Reveal({ children, y = 60, scale, delay = 0, duration = 1.2, className, as = 'div' }: RevealProps) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, amount: 0 })
  const [forced, setForced] = useState(false)
  const shown = inView || forced

  useEffect(() => {
    const el = ref.current
    if (!el || shown) return
    pending.set(el, () => setForced(true))
    schedule()
    return () => { pending.delete(el) }
  }, [shown])

  if (reduce || !canObserve) {
    const Tag = as
    return <Tag className={className}>{children}</Tag>
  }

  const M = tags[as] as typeof motion.div
  const hidden = scale != null ? { opacity: 0, scale } : { opacity: 0, y }
  const visible = scale != null ? { opacity: 1, scale: 1 } : { opacity: 1, y: 0 }
  return (
    <M
      ref={ref as Ref<HTMLDivElement>}
      className={className}
      initial={hidden}
      animate={shown ? visible : hidden}
      transition={{ duration, ease: EASE_OUT, delay }}
    >
      {children}
    </M>
  )
}
