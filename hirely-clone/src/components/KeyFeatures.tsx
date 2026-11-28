import { useState } from 'react'
import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'
import { Button } from '../ui/Button'

const items = [
  {
    title: 'Seamless workflows with Hirely',
    text: 'Seamless Integration Across All HR Processes From recruitment to employee engagement, Hirely integrates all your HR processes into one platform.',
  },
  { title: 'Unified HR Operations, Simplified', text: 'Manage hiring, onboarding, payroll, and performance in one streamlined platform.' },
  { title: 'Modern HR, Built for Growing Teams', text: 'Scale your people operations with flexible tools designed to adapt as your company grows.' },
]

// Desktop/tablet image cards: sticky at top 120 and 750px apart in flow, so each
// new card slides over the previous one. Heights from the reference dump.
const cards = [
  { src: A.feat1, fit: 'object-cover', cls: 'md:h-[589px] lg:h-[621px]' },
  { src: A.feat2, fit: 'object-contain', cls: 'md:mt-[161px] md:h-[557px] lg:mt-[129px]' },
  { src: A.feat3, fit: 'object-contain', cls: 'md:mt-[193px] md:h-[557px]' },
]

export function KeyFeatures() {
  // Stage 1.2 drives `active` from scroll position.
  const [active] = useState(0)

  return (
    <section className="bg-white py-[60px] md:py-[50px] lg:py-[60px]">
      <div className="mx-auto flex w-full max-w-features flex-col gap-6 px-[15px] md:flex-row md:justify-between md:gap-[30px]">
        {/* Left column (sticky on tablet/desktop) */}
        <div className="flex flex-col md:sticky md:top-[120px] md:w-[calc(50%-15px)] md:self-start lg:w-[604px]">
          <Reveal y={60}><p className="eyebrow">Key Features</p></Reveal>
          <Reveal y={60} delay={0.1} className="mt-4"><h2 className="h2">Hirely to match your HR and payroll needs.</h2></Reveal>
          <Reveal y={60} delay={0.2} className="mt-5 md:mt-4 lg:mt-5"><p className="text-body">Concepts to fit your HR management app</p></Reveal>
          <Reveal y={60} delay={0.3} className="mt-5 md:mt-[23px] lg:mt-[30px]"><Button label="Try Hirely" /></Reveal>

          <ul className="mt-10 flex flex-col gap-[10px]">
            {items.map((it, i) => {
              const on = i === active
              const last = i === items.length - 1
              return (
                <li
                  key={it.title}
                  className={`relative overflow-hidden rounded-card px-5 ${on ? 'pb-[10px] pt-8' : `pt-[22px] ${last ? 'pb-[22px]' : 'pb-[10px]'}`} md:px-6 md:pb-0 md:pt-6 ${on ? 'md:h-[152px]' : 'md:h-[61px]'}`}
                >
                  <div className={`absolute inset-0 rounded-card bg-surface transition-opacity ${on ? 'opacity-100' : 'opacity-0'}`} />
                  <div className="relative flex flex-col gap-[10px] md:gap-3">
                    <h5 className="text-[18px] font-bold leading-[1.4]">{it.title}</h5>
                    <p className={`text-body ${on ? 'md:max-w-[486px]' : 'hidden md:block md:max-w-[400px]'}`}>{it.text}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        {/* Phone: a single image card (the active one) */}
        <div className="mt-[6px] rounded-card bg-surface p-[30px] md:hidden">
          <img src={cards[active].src} alt="" className="aspect-[415/441] w-full object-cover" />
        </div>

        {/* Tablet/desktop: stacking sticky cards */}
        <div className="hidden md:flex md:w-[calc(50%-15px)] md:flex-col md:pb-[1032px] lg:w-[615px] lg:pb-[1064px]">
          {cards.map((c, i) => (
            <div
              key={i}
              className={`sticky top-[120px] flex items-center justify-center rounded-card bg-surface p-[30px] lg:px-[100px] lg:py-16 ${c.cls}`}
            >
              <img src={c.src} alt="" className={`h-[448px] w-full lg:h-[441px] ${c.fit}`} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
