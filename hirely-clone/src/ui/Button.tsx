import { A } from './assets'

type Variant = 'dark' | 'light' | 'white' | 'green'

// Base and hover colours (REFERENCE.md §4 rows 17–19). The hover background is an
// overlay that fades in, and the hover text colour lives on the second label copy,
// so the hover only animates opacity and transform.
const look: Record<Variant, { base: string; text: string; hoverBg: string; hoverText: string; arrow: string; hoverArrow: string }> = {
  dark: { base: 'bg-ink', text: 'text-white', hoverBg: 'bg-accent', hoverText: 'text-ink', arrow: '', hoverArrow: 'invert-[0.8]' },
  light: { base: 'bg-surface', text: 'text-ink', hoverBg: 'bg-ink', hoverText: 'text-white', arrow: 'invert-[0.8]', hoverArrow: '' },
  white: { base: 'bg-white', text: 'text-ink', hoverBg: 'bg-ink', hoverText: 'text-white', arrow: 'invert-[0.8]', hoverArrow: '' },
  green: { base: 'bg-accent', text: 'text-ink', hoverBg: 'bg-ink', hoverText: 'text-white', arrow: 'invert-[0.8]', hoverArrow: '' },
}

type Props = {
  label: string
  variant?: Variant
  href?: string | null
  arrow?: boolean
  /** Text-roll label (two stacked copies). Hero buttons crossfade instead. */
  roll?: boolean
  shadow?: boolean
  className?: string
}

const T = 'duration-[400ms] ease-in-out'
const HOVER = 'group-hover:opacity-100 group-focus-visible:opacity-100'

// 44px tall, radius 10, padding 11px 16px, gap 4px. Hover (~400ms ease-in-out):
// background changes, the label rolls up (or crossfades), the arrow exits up-right
// while a second arrow enters from bottom-left.
export function Button({ label, variant = 'dark', href = './contact', arrow = true, roll = true, shadow, className = '' }: Props) {
  const v = look[variant]
  return (
    <a
      href={href ?? undefined}
      className={`group relative inline-flex h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-btn px-4 text-base leading-[1.4] ${v.base} ${v.text} ${shadow ? 'shadow-soft' : ''} ${className}`}
    >
      <span aria-hidden className={`absolute inset-0 rounded-[inherit] opacity-0 transition-opacity ${T} ${HOVER} ${v.hoverBg}`} />
      {roll ? (
        <span className="relative block h-[22.4px] overflow-hidden">
          <span className={`block transition-transform ${T} group-hover:-translate-y-full group-focus-visible:-translate-y-full`}>{label}</span>
          <span aria-hidden className={`block transition-transform ${T} group-hover:-translate-y-full group-focus-visible:-translate-y-full ${v.hoverText}`}>{label}</span>
        </span>
      ) : (
        <span className="relative grid">
          <span className={`col-start-1 row-start-1 transition-opacity ${T} group-hover:opacity-0 group-focus-visible:opacity-0`}>{label}</span>
          <span aria-hidden className={`col-start-1 row-start-1 opacity-0 transition-opacity ${T} ${HOVER} ${v.hoverText}`}>{label}</span>
        </span>
      )}
      {arrow && (
        <span className="relative block h-[18px] w-[18px] overflow-hidden">
          <span className={`absolute inset-0 transition-transform ${T} group-hover:translate-x-[18px] group-hover:-translate-y-[18px] group-focus-visible:translate-x-[18px] group-focus-visible:-translate-y-[18px]`}>
            <img src={A.arrow} alt="" width={18} height={18} className={`absolute left-0 top-0 ${v.arrow}`} />
            <img src={A.arrow} alt="" width={18} height={18} aria-hidden className={`absolute -left-[18px] top-[18px] ${v.hoverArrow}`} />
          </span>
        </span>
      )}
    </a>
  )
}
