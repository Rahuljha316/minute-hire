import { useRef, type RefObject } from 'react'
import { m, useMotionTemplate, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import { A } from '../ui/assets'
import { useMediaQuery } from '../ui/motion'
import { Reveal } from '../ui/Reveal'
import { Button } from '../ui/Button'

// Scroll-linked tilt, read from the reference (REFERENCE.md Build notes, Stage 1.2):
// transform: perspective(1200px) rotateX(θ), origin 50% 50%, θ goes linearly from 30°
// at scrollY 0 to 0° when the hero's bottom reaches the viewport bottom
// (useScroll offset ["start start", "end end"]). No tilt at phone width.
function useHeroTilt(target: RefObject<HTMLElement>) {
  const reduce = useReducedMotion()
  const tilts = useMediaQuery('(min-width: 810px)')
  const { scrollYProgress } = useScroll({ target, offset: ['start start', 'end end'] })
  const smooth = useSpring(scrollYProgress, { stiffness: 400, damping: 60, restDelta: 0.0005 })
  const deg = useTransform(smooth, [0, 1], [30, 0])
  const transform = useMotionTemplate`perspective(1200px) rotateX(${deg}deg)`
  return reduce || !tilts ? 'none' : transform
}

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const transform = useHeroTilt(ref)
  return (
    <section ref={ref} className="relative flex flex-col overflow-hidden py-10 md:py-[50px] lg:py-[60px]">
      {/* Gradient wash is a bitmap. It ends a fixed distance above the section bottom. */}
      <picture className="pointer-events-none absolute inset-x-0 top-0 bottom-[230px] md:bottom-[516px] lg:bottom-[736px]">
        <source media="(min-width: 810px)" srcSet={A.heroBg} />
        <img src={A.heroBgPhone} alt="" width={780} height={1800} {...{ fetchpriority: "high" }} className="h-full w-full object-cover" />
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

        {/* Dashboard mockup with the scroll-linked tilt. .hero-tilt is the static
            start state used before hydration. */}
        <div className="w-full md:max-w-[1064px]">
          <m.div data-hero-tilt style={{ transform }} className="hero-tilt h-[255px] overflow-hidden rounded-[10px] shadow-mock-phone md:h-auto md:rounded-card md:shadow-mock">
            <img src={A.heroMock} srcSet={A.heroMockSet} sizes="(min-width: 1094px) 1064px, calc(100vw - 30px)" width={1280} height={948} {...{ fetchpriority: "high" }} alt="Hirely dashboard" className="block h-auto w-full md:aspect-[4244/3144]" />
          </m.div>
        </div>
      </div>
    </section>
  )
}
