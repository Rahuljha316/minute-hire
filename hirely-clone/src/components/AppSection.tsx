import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'
import { Button } from '../ui/Button'
import { SectionHead } from '../ui/SectionHead'

export function AppSection() {
  return (
    <section className="bg-white py-10 md:py-[50px] lg:py-[60px]">
      <div className="container-x flex flex-col gap-10 lg:gap-[60px]">
        <SectionHead
          eyebrow="APP"
          title="Make payroll a breeze."
          titleClass="max-w-[449px]"
          text="Hirely connects with the tools you already use to make payroll a breeze."
        />

        <div className="mx-auto flex w-full flex-col gap-5 md:flex-row lg:max-w-[1064px]">
          {/* App-card */}
          <Reveal y={100} delay={0.1} className="flex flex-col gap-6 rounded-card bg-surface p-5 md:w-1/2 md:p-[30px] lg:w-[414px] lg:shrink-0 lg:gap-[63px] lg:px-[30px] lg:pb-[30px] lg:pt-[50px]">
            <Reveal y={60} className="flex justify-center">
              {/* 1px #E2E4E9 border drawn over the image, like Framer's --border overlay */}
              <div className="relative w-full rounded-box after:pointer-events-none after:absolute after:inset-0 after:rounded-box after:border after:border-[#E2E4E9] lg:w-[269px]">
                <img src={A.appCard} alt="Payment card" className="aspect-[320/347] w-full rounded-box object-cover md:aspect-auto md:h-[460px] lg:h-[298px] lg:w-[269px]" />
              </div>
            </Reveal>
            <Reveal y={90} className="flex max-w-[327px] flex-col gap-3">
              <h3 className="text-[22px] font-bold leading-[1.4]">Accurate &amp; timely payments</h3>
              <p className="text-body">Automatically calculate salaries, deductions, and bonuses to ensure employees.</p>
            </Reveal>
          </Reveal>

          {/* App-card-alt */}
          <Reveal y={100} delay={0.1} className="relative flex h-[558px] flex-col justify-end overflow-hidden rounded-card bg-pale p-5 md:h-auto md:w-1/2 md:p-[30px] lg:h-[529px] lg:w-[630px] lg:shrink-0 lg:flex-row lg:items-end lg:justify-between lg:pl-[22px]">
            <Reveal y={60} className="absolute -left-5 -top-5 h-[548px] w-[calc(100%+20px)] md:h-[574px] lg:inset-0 lg:h-full lg:w-full">
              <img src={A.appCardAlt} alt="" className="h-full w-full rounded-box object-cover object-left lg:object-center" />
            </Reveal>
            <Reveal y={90} className="relative flex max-w-[327px] flex-col gap-3 lg:max-w-[360px]">
              <h3 className="text-[22px] font-bold leading-[1.4]">Compliance made easy</h3>
              <p className="text-body">Stay aligned with local tax laws and labor regulations through built-in compliance features.</p>
            </Reveal>
            <Reveal y={40} className="relative mt-5 lg:mt-0">
              <Button label="Try Hirely" variant="white" href={null} />
            </Reveal>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
