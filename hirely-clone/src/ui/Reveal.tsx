import type { ElementType, ReactNode } from 'react'

// Entrance-animation wrapper. Stage 1.1: renders children with no motion.
// Stage 1.2 will animate opacity 0->1 and translateY(y)->0 once in view,
// with `delay` (seconds) for the 100ms stagger described in REFERENCE.md §4.
export type RevealProps = {
  children: ReactNode
  y?: number
  scale?: number
  delay?: number
  className?: string
  as?: ElementType
}

export function Reveal({ children, className, as: Tag = 'div' }: RevealProps) {
  return <Tag className={className}>{children}</Tag>
}
