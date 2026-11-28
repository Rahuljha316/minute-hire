import type { ReactNode } from 'react'
import { A } from '../ui/assets'
import { Reveal } from '../ui/Reveal'
import { SectionHead } from '../ui/SectionHead'

function CardText({ badge, title, text }: { badge: string; title: string; text: string }) {
  return (
    <div className="flex flex-col items-start gap-5">
      <Reveal y={0} className="rounded-badge bg-pale px-[14px] py-[10px] text-[14px] leading-[1.4]">{badge}</Reveal>
      <Reveal y={0} className="flex flex-col gap-3">
        <h3 className="text-[18px] font-bold leading-[1.4] md:text-[20px] lg:text-[22px]">{title}</h3>
        <p className="text-body">{text}</p>
      </Reveal>
    </div>
  )
}

// Tiles sit on the corners of a square whose centres are 105px from the ring centre
// (the measured layout at rotation 0). Stage 1.2 rotates the ring and counter-rotates the tiles.
const tiles: { src: string; x: -1 | 1; y: -1 | 1; size: string }[] = [
  { src: A.orbitOlab, x: -1, y: -1, size: 'w-[70px]' },
  { src: A.orbitElio, x: 1, y: -1, size: 'w-[70px]' },
  { src: A.orbitVg, x: 1, y: 1, size: 'w-[70px] md:w-[72px] lg:w-[76px]' },
  { src: A.orbitQk, x: -1, y: 1, size: 'w-[70px] md:w-[72px] lg:w-[76px]' },
]

function Orbit() {
  return (
    <div className="relative h-[280px] w-[280px] md:h-[387px] md:w-[387px] lg:h-[390px] lg:w-[390px]">
      <div className="orbit-ring absolute inset-0 rounded-full">
        {tiles.map((t, i) => (
          <div
            key={i}
            className="absolute left-1/2 top-1/2"
            style={{ transform: `translate(calc(-50% + ${t.x * 105}px), calc(-50% + ${t.y * 105}px))` }}
          >
            <img src={t.src} alt="" width={76} height={76} loading="lazy" className={`orbit-tile aspect-square h-auto ${t.size}`} />
          </div>
        ))}
      </div>
      <img src={A.appIcon} alt="Hirely" width={130} height={130} loading="lazy" className="absolute left-1/2 top-1/2 h-[100px] w-[100px] -translate-x-1/2 -translate-y-1/2 md:h-[130px] md:w-[130px]" />
    </div>
  )
}

function Card({ box, children }: { box: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      {box}
      {children}
    </div>
  )
}

export function ExtraFeatures() {
  return (
    <section className="bg-white py-10 md:py-[50px] lg:py-[60px]">
      <div className="container-x flex flex-col gap-10 md:gap-[60px] md:py-[10px]">
        <SectionHead
          eyebrow="EXTRA FEATURES"
          title="Seamless operations and better outcomes."
          titleClass="max-w-[567px]"
          text="Say goodbye to spreadsheets and scattered systems. Keep detailed employee records."
          textClass="max-w-[359px]"
        />
        <div className="flex flex-col gap-10 md:flex-row md:gap-5">
          <Card
            box={
              <Reveal y={80} className="flex items-center justify-center rounded-card bg-surface p-[30px] md:p-[70px]">
                <img src={A.notification} alt="Attendance notification" width={273} height={259} loading="lazy" className="h-auto w-[273px] max-w-full" />
              </Reveal>
            }
          >
            <CardText badge="Smarter" title="Smart Notifications & Reminders" text="Stay ahead of critical tasks with automatic alerts and deadlines." />
          </Card>
          <Card
            box={
              <Reveal y={80} delay={0.1} className="flex h-[400px] items-center justify-center overflow-hidden rounded-box bg-surface py-[60px]">
                <Orbit />
              </Reveal>
            }
          >
            <CardText
              badge="Integrates"
              title="Plug-and-play integrations with your favorite tools"
              text="Give employees control over their own data—from updating personal info to managing leave requests—all through a secure, intuitive portal."
            />
          </Card>
        </div>
      </div>
    </section>
  )
}
