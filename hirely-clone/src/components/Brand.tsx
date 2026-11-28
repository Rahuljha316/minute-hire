import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'

export function Brand() {
  // 5 logos repeated 4x, as in the reference. Stage 1.2 animates the track (~70px/s).
  const logos = [...A.brands, ...A.brands, ...A.brands, ...A.brands]
  return (
    <section className="bg-white py-10 md:py-[50px] lg:py-[60px]">
      <div className="container-x flex flex-col gap-6 md:gap-[30px] lg:gap-[60px]">
        <Reveal y={60}>
          <p className="text-center text-body">
            Connect <span className="text-ink">4,200+</span> High performing team
          </p>
        </Reveal>
        <Reveal y={10} delay={0.2}>
          <div className="marquee-mask overflow-hidden">
            <ul className="marquee-track flex w-max items-center gap-[105px] pl-[65px]">
              {logos.map((l, i) => (
                <li key={i} className="shrink-0">
                  <img src={l.src} alt={i < 5 ? l.alt : ''} width={l.w} height={20} className="h-5" />
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
