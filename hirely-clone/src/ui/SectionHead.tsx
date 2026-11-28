import type { ReactNode } from 'react'
import { Reveal } from './Reveal'
import { Button } from './Button'

// Centred section heading block: eyebrow, H2, paragraph, dark "Try Hirely" button.
export function SectionHead({ eyebrow, title, text, titleClass = '', textClass = 'max-w-[328px]', className = '' }: {
  eyebrow: string
  title: ReactNode
  text: string
  titleClass?: string
  textClass?: string
  className?: string
}) {
  return (
    <div className={`flex flex-col items-center text-center ${className}`}>
      <Reveal y={60}><p className="eyebrow">{eyebrow}</p></Reveal>
      <Reveal y={60} delay={0.1} className="mt-4"><h2 className={`h2 ${titleClass}`}>{title}</h2></Reveal>
      <Reveal y={60} delay={0.2} className="mt-5 md:mt-4 lg:mt-5"><p className={`text-body ${textClass}`}>{text}</p></Reveal>
      <Reveal y={60} delay={0.3} className="mt-5 md:mt-[23px] lg:mt-[30px]"><Button label="Try Hirely" /></Reveal>
    </div>
  )
}
