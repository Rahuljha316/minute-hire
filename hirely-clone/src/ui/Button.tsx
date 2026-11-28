import { A } from './assets'

type Variant = 'dark' | 'light' | 'white' | 'green'

const bg: Record<Variant, string> = {
  dark: 'bg-ink text-white',
  light: 'bg-surface text-ink',
  white: 'bg-white text-ink',
  green: 'bg-accent text-ink',
}

type Props = {
  label: string
  variant?: Variant
  href?: string | null
  arrow?: boolean
  /** Text-roll label (two stacked copies). Hero buttons don't roll. */
  roll?: boolean
  shadow?: boolean
  className?: string
}

// 44px tall, radius 10, padding 11px 16px, gap 4px. The doubled label and
// doubled arrow are the structure for the hover roll added in Stage 1.2.
export function Button({ label, variant = 'dark', href = './contact', arrow = true, roll = true, shadow, className = '' }: Props) {
  const invert = variant === 'dark' ? '' : 'invert-[0.8]'
  return (
    <a
      href={href ?? undefined}
      className={`group inline-flex h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-btn px-4 text-base leading-[1.4] ${bg[variant]} ${shadow ? 'shadow-soft' : ''} ${className}`}
    >
      {roll ? (
        <span className="relative block h-[22.4px] overflow-hidden">
          <span className="block">{label}</span>
          <span className="block" aria-hidden>{label}</span>
        </span>
      ) : (
        <span>{label}</span>
      )}
      {arrow && (
        <span className="relative block h-[18px] w-[18px] overflow-hidden">
          <img src={A.arrow} alt="" width={18} height={18} className={`absolute left-0 top-0 ${invert}`} />
          <img src={A.arrow} alt="" width={18} height={18} aria-hidden className={`absolute -left-[18px] top-[18px] ${invert}`} />
        </span>
      )}
    </a>
  )
}
