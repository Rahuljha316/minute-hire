import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'
import { Button } from '../ui/Button'

export function Hero() {
  return (
    <section className="relative flex flex-col overflow-hidden py-10 md:py-[50px] lg:py-[60px]">
      {/* Gradient wash is a bitmap. It ends a fixed distance above the section bottom. */}
      <picture className="pointer-events-none absolute inset-x-0 top-0 bottom-[230px] md:bottom-[516px] lg:bottom-[736px]">
        <source media="(min-width: 810px)" srcSet={A.heroBg} />
        <img src={A.heroBgPhone} alt="" className="h-full w-full object-cover" />
      </picture>

      <div className="container-x relative flex flex-col items-center gap-[50px] pt-[120px] md:gap-[76px] md:pt-[150px] lg:pt-[154px]">
        <div className="flex flex-col items-center text-center">
          <Reveal y={24}>
            <p className="rounded-btn bg-white px-3 py-2 text-[14px] leading-[1.4] shadow-soft">Simple and integrated HR tools</p>
          </Reveal>
          <h1 className="h1 mt-4 md:mt-6">
            <Reveal y={45} delay={0.1} as="span" className="block">Hirely, Simple</Reveal>
            <Reveal y={45} delay={0.2} as="span" className="block">and hassle-free</Reveal>
          </h1>
          <Reveal y={40} delay={0.3} className="mt-4 md:mt-5 lg:mt-[30px]">
            <p className="max-w-[328px] text-body">Simple payroll, integrated HR tools, and expert support, all in one place.</p>
          </Reveal>
          <Reveal y={24} delay={0.4} className="mt-6 md:mt-[30px] lg:mt-10">
            <div className="flex flex-col items-center gap-[17px] md:flex-row md:gap-4">
              <Button label="Try Hirely for free" variant="green" arrow={false} roll={false} />
              <Button label="Book a demo" variant="white" arrow={false} roll={false} shadow />
            </div>
          </Reveal>
        </div>

        {/* Dashboard mockup. The wrapper carries the scroll-linked rotateX tilt (Stage 1.2);
            for now it sits at the load-time angle of 30deg on tablet/desktop. */}
        <div className="w-full [perspective:1200px] md:max-w-[1064px]">
          <div className="hero-tilt h-[255px] overflow-hidden rounded-[10px] shadow-mock-phone md:h-auto md:rounded-card md:shadow-mock">
            <img src={A.heroMock} alt="Hirely dashboard" className="block w-full md:aspect-[4244/3144]" />
          </div>
        </div>
      </div>
    </section>
  )
}
