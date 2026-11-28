import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'
import { Button } from '../ui/Button'

export function CTA() {
  return (
    <section className="bg-white py-10 md:py-[50px] lg:py-[60px]">
      <div className="container-x">
        <div className="relative overflow-hidden rounded-cta px-[15px] py-10 text-center md:py-[100px] lg:py-[130px]">
          <img src={A.ctaBg} srcSet={A.ctaBgSet} sizes="(min-width: 1310px) 1280px, calc(100vw - 30px)" width={1280} height={634} loading="lazy" decoding="async" alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="relative flex flex-col items-center">
            <Reveal y={50}><p className="text-[14px] leading-[1.4]">Sign up</p></Reveal>
            <Reveal y={70} delay={0.2} className="mt-4">
              <h2 className="h1 lg:max-w-[802px]">Start building a better workflow</h2>
            </Reveal>
            <Reveal y={50} delay={0.4} className="mt-4 lg:mt-5">
              <p className="max-w-[328px]">Simple payroll, integrated HR tools, and expert support, all in one place.</p>
            </Reveal>
            <Reveal y={50} delay={0.6} className="mt-5 md:mt-[30px] lg:mt-10">
              <Button label="Try Hirely for free" variant="white" arrow={false} />
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  )
}
