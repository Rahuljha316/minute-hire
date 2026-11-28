import { useState } from 'react'
import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'
import { Button } from '../ui/Button'

const questions = [
  'What features are included in the HR management app?',
  'How do I get started on Zaift?',
  'Is the app suitable for small and medium-sized businesses?',
  'Can I integrate this app with other tools we use?',
  'How secure is our employee data on this platform?',
]
// The reference shows the same answer for every item.
const ANSWER =
  'Our app offers employee onboarding, leave management, attendance tracking, payroll integration, performance reviews, and document storage—everything you need to streamline your HR processes.'

export function FAQ() {
  // One item open at a time; clicking the open item keeps it open.
  const [open, setOpen] = useState(0)

  return (
    <section className="bg-white py-10 md:py-[50px] lg:py-[60px]">
      <div className="container-x flex flex-col gap-[30px] lg:flex-row lg:justify-between lg:gap-5">
        <div className="flex max-w-[450px] flex-col items-start md:max-w-none lg:w-[522px]">
          <Reveal y={60}><h2 className="h2">Frequenlty asked questions</h2></Reveal>
          <Reveal y={60} delay={0.2} className="mt-[26px] lg:mt-[30px]">
            <Button label="Try Hirely" variant="light" />
          </Reveal>
        </div>

        <Reveal y={100} className="flex max-w-[630px] flex-col gap-4 md:max-w-none lg:w-[630px] lg:shrink-0">
          {questions.map((q, i) => {
            const on = i === open
            return (
              <div key={q} className="relative rounded-card bg-surface px-1 pb-1 pt-[21px] md:pt-7">
                {/* Open-state background crossfades over the grey one. */}
                <div aria-hidden className={`absolute inset-0 rounded-card bg-pale transition-opacity duration-[330ms] ease-out ${on ? 'opacity-100' : 'opacity-0'}`} />
                <button
                  type="button"
                  id={`faq-q-${i}`}
                  aria-expanded={on}
                  aria-controls={`faq-a-${i}`}
                  onClick={() => setOpen(i)}
                  className="relative flex w-full items-start justify-between pl-[10px] pr-[10px] text-left md:pl-[30px] md:pr-5"
                >
                  <span className="min-h-6 leading-[1.4]">{q}</span>
                  <img src={A.faqChevron} alt="" width={24} height={24} className={`shrink-0 transition-transform duration-[330ms] ease-out ${on ? 'scale-[0.8]' : ''}`} />
                </button>
                {/* Height animates via grid rows 0fr <-> 1fr (~330ms). */}
                <div
                  className={`relative grid pt-[10px] transition-[grid-template-rows] duration-[330ms] ease-[cubic-bezier(0.33,1,0.68,1)] md:pt-[18px] ${on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                  id={`faq-a-${i}`}
                  role="region"
                  aria-labelledby={`faq-q-${i}`}
                  aria-hidden={!on}
                  {...(on ? {} : { inert: '' })}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div className="rounded-box bg-white p-4 md:pb-[26px] md:pl-[26px] md:pr-[22px] md:pt-[26px]">
                      <p>{ANSWER}</p>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </Reveal>
      </div>
    </section>
  )
}
