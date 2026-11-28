import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'

const QUOTE = 'Hirely has redefined the way I manage recruitment, employee engagement, and HR workflows.'

export function Author() {
  const words = QUOTE.split(' ')
  return (
    <section className="relative overflow-hidden bg-white pb-[60px] pt-10 md:py-[50px] lg:py-[60px]">
      <img src={A.authorBg} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="container-x relative flex flex-col items-center text-center">
        <Reveal scale={0.5}><img src={A.quote} alt="" width={55} height={42} /></Reveal>
        {/* One span per character for the scroll-linked reveal (Stage 1.2).
            Unrevealed characters sit at opacity 0.2. Words are kept unbreakable. */}
        <h3 className="mt-4 font-quote text-[26px] font-medium leading-[1.2] tracking-[-0.78px] md:mt-5 md:max-w-[700px] md:text-[30px] md:tracking-[-0.9px] lg:mt-[26px] lg:max-w-[730px] lg:text-[36px] lg:tracking-[-1.08px]" aria-label={QUOTE}>
          {words.map((w, wi) => (
            <span key={wi}>
              <span className="inline-block whitespace-nowrap" aria-hidden>
                {[...w].map((c, ci) => (
                  <span key={ci} className="q-char opacity-20">{c}</span>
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
