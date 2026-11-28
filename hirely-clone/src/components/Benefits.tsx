import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'
import { Button } from '../ui/Button'

const cards = [
  { icon: A.benefitIntegrated, title: 'Fully Integrated', text: 'Connects with all major accounting software and pension schemes.' },
  { icon: A.benefitSupport, title: 'Expert Support', text: 'Get fast, accurate help from HR and payroll professionals.' },
  { icon: A.benefitTime, title: 'Time-Saving', text: 'Run payroll in minutes, onboard employees easily, automate tasks.' },
]

export function Benefits() {
  return (
    <section className="bg-white py-10 md:py-[50px] lg:py-[100px]">
      <div className="container-x flex flex-col gap-10 lg:gap-[60px]">
        {/* Heading: left-aligned on phone, centred from tablet up */}
        <div className="flex flex-col items-start text-left md:items-center md:text-center">
          <Reveal y={60}><p className="eyebrow">Benefits</p></Reveal>
          <h2 className="h2 mt-4">
            <Reveal y={60} delay={0.1} as="span" className="block">Save time</Reveal>
            <Reveal y={60} delay={0.1} as="span" className="block">Stay compliant</Reveal>
          </h2>
          <Reveal y={60} delay={0.2} className="mt-5 md:mt-4 lg:mt-5">
            <p className="max-w-[328px] text-body">Simple payroll, integrated HR tools, and expert support, all in one place.</p>
          </Reveal>
          <Reveal y={60} delay={0.3} className="mt-[30px] md:mt-[23px] lg:mt-[30px]"><Button label="Try Hirely" /></Reveal>
        </div>

        <div className="mx-auto flex w-full max-w-[324px] flex-col gap-[19px] md:max-w-[1032px] md:flex-row md:gap-5 lg:gap-[30px]">
          {cards.map((c, i) => (
            <Reveal key={c.title} y={80} delay={[0, 0.2, 0.3][i]} className="flex flex-1 flex-col items-center gap-5 text-center">
              <img src={c.icon} alt="" width={30} height={30} />
              <div className="flex flex-col gap-3">
                <h3 className="text-[22px] font-bold leading-[1.4]">{c.title}</h3>
                <p className="text-body">{c.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
