import { A } from '../ui/assets'

const pages = [
  { label: 'Features', href: './features' },
  { label: 'Company', href: './company' },
  { label: 'Article', href: './blogs' },
  { label: 'Article Single', href: './blogs/hiring-made-simple-with-our-new-ai-powered-candidate-matching' },
  { label: 'Pricing', href: './pricing' },
]

function LinkCol({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div className="flex flex-col">
      <p className="text-body">{title}</p>
      <ul className="mt-[7.6px] flex flex-col gap-2">
        {links.map((l) => (
          <li key={l.label}>
            <a href={l.href} className="block font-normal leading-[1.3]">{l.label}</a>
          </li>
        ))}
      </ul>
    </div>
  )
}

const ext = { target: '_blank', rel: 'noopener noreferrer' }

export function Footer() {
  return (
    <footer className="bg-white pb-3 pt-5">
      <div className="container-x">
        <div className="flex flex-col gap-[30px] md:gap-[39px] lg:grid lg:grid-cols-[445px_191px_1fr_298px] lg:gap-0">
          {/* Logo + email */}
          <div className="flex flex-col">
            <a href="./"><img src={A.logo} alt="Hirely" width={92} height={27} /></a>
            <p className="mt-5 text-body lg:mt-[50px]">Email</p>
            <a href="mailto:support@onixtheme.com" {...ext} className="mt-[8.6px]">support@onixtheme.com</a>
          </div>

          {/* Tablet: link columns and newsletter share one row; desktop: grid cells */}
          <div className="flex flex-col gap-[30px] md:flex-row md:justify-between lg:contents">
            <div className="grid grid-cols-2 md:flex md:gap-10 lg:contents">
              <LinkCol title="Pages" links={pages} />
              <div className="flex flex-col gap-10 md:flex-row md:gap-10 lg:flex-col lg:gap-[30px]">
                <LinkCol title="Utility" links={[{ label: '404', href: './404' }]} />
                <LinkCol
                  title="Policy"
                  links={[
                    { label: 'Privacy Policy', href: './privacy/privacy-policy' },
                    { label: 'Terms & Conditions', href: './terms/privacy-policy' },
                  ]}
                />
              </div>
            </div>
            <div className="md:w-[calc(50%-40px)] lg:col-start-4 lg:w-auto">
              <p className="text-[22px] font-bold leading-[1.4]">Newsletter</p>
              <form className="mt-[11px] flex gap-1" onSubmit={(e) => e.preventDefault()}>
                <input
                  type="email"
                  placeholder="Email"
                  aria-label="Email"
                  className="h-[43px] w-full min-w-0 flex-1 rounded-btn bg-surface p-3 font-[Inter,system-ui,sans-serif] text-base text-ink placeholder:text-muted focus:outline-none md:w-[190px] md:flex-none"
                />
                <button type="submit" className="h-11 w-[104px] shrink-0 rounded-btn bg-ink px-4 text-white">Subscribe</button>
              </form>
            </div>
          </div>
        </div>

        <div className="mt-[30px] h-px bg-surface md:mt-[49px] lg:mt-[50px]" />
        <p className="mt-[11px] text-center text-[14px] leading-[1.4]">
          © Copyright 2025 | Design &amp; Developed By{' '}
          <a href="https://onixtheme.com" {...ext}>Onixtheme</a> -{' '}
          <a href="https://onixtheme.com/terms-of-service" {...ext}>License</a> | Powered By{' '}
          <a href="https://www.framer.com/?via=onixtheme" {...ext}>Framer</a>
        </p>
      </div>
    </footer>
  )
}
