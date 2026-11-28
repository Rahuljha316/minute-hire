import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { A } from '../ui/assets'

type Menu = 'home' | 'pages' | null

const pagesCol = [
  { label: 'Home V1', href: '/', current: true },
  { label: 'Home V2', href: '#' },
  { label: 'Feature', href: '#features' },
  { label: 'Company', href: '#' },
  { label: 'Article', href: '#' },
]
const innerCol = [
  { label: 'Pricing', href: '#' },
  { label: 'Article Single', href: '#' },
  { label: 'Contact', href: '#' },
]

function Chevron({ open }: { open: boolean }) {
  return (
    <img
      src={A.chevronNav}
      alt=""
      width={14}
      height={14}
      className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
    />
  )
}

// Dropdowns fade in/out over ~180ms ease-out (REFERENCE.md §4 row 22).
function Fade({ children }: { children: ReactNode }) {
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
      {children}
    </m.div>
  )
}

// Nav Pricing / Contact: hover background -> #A4FF79 (overlay fade); Contact's text
// crossfades white -> ink. Only opacity animates.
function NavButton({ href, label, dark }: { href: string; label: string; dark?: boolean }) {
  const T = 'transition-opacity duration-[400ms] ease-in-out'
  return (
    <a href={href} className={`group relative flex h-11 items-center rounded-btn px-4 ${dark ? 'bg-ink text-white' : 'bg-surface'}`}>
      <span aria-hidden className={`absolute inset-0 rounded-[inherit] bg-accent opacity-0 group-hover:opacity-100 ${T}`} />
      <span className="relative grid">
        <span className={`col-start-1 row-start-1 ${dark ? `group-hover:opacity-0 ${T}` : ''}`}>{label}</span>
        {dark && <span aria-hidden className={`col-start-1 row-start-1 text-ink opacity-0 group-hover:opacity-100 ${T}`}>{label}</span>}
      </span>
    </a>
  )
}

function HomeDropdown() {
  return (
    <div id="nav-home" className="absolute left-0 top-[calc(100%+12px)] w-[160px] rounded-box bg-white p-3 shadow-soft">
      <a href="/" className="block py-[10px] font-normal leading-[1.3] text-ink">Home V1</a>
      <a href="#" className="block py-[10px] font-normal leading-[1.3] text-dropdown-link">Home V2</a>
    </div>
  )
}

function PagesDropdown() {
  return (
    <div id="nav-pages" className="absolute left-0 top-[calc(100%+12px)] w-[504px] overflow-hidden rounded-box bg-dropdown pb-[22px] pl-[30px] pr-3 pt-[25px]">
      <div className="absolute inset-x-0 top-0 h-[6px] bg-accent" />
      <div className="flex gap-6">
        <div className="w-[120px]">
          <p className="text-[18px] leading-[1.4] text-dropdown-head">Pages</p>
          <ul className="mt-3">
            {pagesCol.map((l) => (
              <li key={l.label}>
                <a href={l.href} className={`block py-[9.6px] font-normal leading-[1.3] ${l.current ? 'text-white' : 'text-dropdown-link'}`}>{l.label}</a>
              </li>
            ))}
          </ul>
        </div>
        <div className="w-[120px]">
          <p className="text-[18px] leading-[1.4] text-dropdown-head">Inner Pages</p>
          <ul className="mt-3">
            {innerCol.map((l) => (
              <li key={l.label}>
                <a href={l.href} className="block py-[9.6px] font-normal leading-[1.3] text-dropdown-link">{l.label}</a>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex-1">
          <p className="text-[18px] leading-[1.4] text-dropdown-head">Utility Pages</p>
          <a href="#" className="mt-4 flex h-14 w-[180px] max-w-full items-center rounded-btn bg-dropdown-tile px-4 font-normal text-dropdown-link">404</a>
        </div>
      </div>
    </div>
  )
}

export function Navbar() {
  const [menu, setMenu] = useState<Menu>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileSub, setMobileSub] = useState<Menu>(null)
  const ref = useRef<HTMLElement>(null)

  // Close desktop dropdowns on outside click.
  useEffect(() => {
    if (!menu) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setMenu(null)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  const toggle = (m: Exclude<Menu, null>) => setMenu((cur) => (cur === m ? null : m))

  return (
    <header ref={ref} className="fixed inset-x-0 top-0 z-30 bg-white">
      {/* Desktop (>=1200) */}
      <nav className="hidden py-5 lg:block">
        <div className="container-x flex h-11 items-center justify-between">
          <div className="flex items-center gap-[125px]">
            <a href="/" className="shrink-0"><img src={A.logo} alt="Hirely" width={92} height={27} /></a>
            <ul className="flex items-center gap-6 text-base leading-[1.4]" onClick={(e) => { if ((e.target as Element).closest('a')) setMenu(null) }}>
              <li className="relative">
                <button type="button" aria-expanded={menu === 'home'} aria-controls="nav-home" onClick={() => toggle('home')} className="flex items-center gap-[5px] text-navlink">
                  Home <Chevron open={menu === 'home'} />
                </button>
                <AnimatePresence>{menu === 'home' && <Fade key="home"><HomeDropdown /></Fade>}</AnimatePresence>
              </li>
              <li className="relative">
                <button type="button" aria-expanded={menu === 'pages'} aria-controls="nav-pages" onClick={() => toggle('pages')} className="flex items-center gap-[5px] text-navlink">
                  Pages <Chevron open={menu === 'pages'} />
                </button>
                <AnimatePresence>{menu === 'pages' && <Fade key="pages"><PagesDropdown /></Fade>}</AnimatePresence>
              </li>
              <li><a href="#features">Features</a></li>
              <li><a href="#">Company</a></li>
              <li><a href="#">Resources</a></li>
            </ul>
          </div>
          <div className="flex items-center gap-4">
            <NavButton href="#" label="Pricing" />
            <NavButton href="#" label="Contact" dark />
          </div>
        </div>
      </nav>

      {/* Tablet + phone (<=1199) */}
      <nav className="lg:hidden">
        <div className="flex h-[75px] items-center justify-between px-[15px]">
          <a href="/"><img src={A.logo} alt="Hirely" width={92} height={27} /></a>
          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            onClick={() => setMobileOpen((o) => !o)}
            className="relative flex h-[26px] w-[26px] items-center justify-center"
          >
            <img src={A.hamburger} alt="" width={26} height={26} className={`absolute inset-0 transition-opacity duration-[400ms] ${mobileOpen ? 'opacity-0' : 'opacity-100'}`} />
            <img src={A.close} alt="" width={17} height={18} className={`transition-opacity duration-[400ms] ${mobileOpen ? 'opacity-100' : 'opacity-0'}`} />
          </button>
        </div>
        {/* Panel height animates 0 -> auto (navbar 75 -> 355px) over ~400ms ease-in-out. */}
        <div
          id="mobile-menu"
          className={`grid transition-[grid-template-rows] duration-[400ms] ease-in-out ${mobileOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
          aria-hidden={!mobileOpen}
          {...(mobileOpen ? {} : { inert: '' })}
        >
          <div className="min-h-0 overflow-hidden">
          {/* Following a link (all in-page) closes the menu. */}
          <div className="bg-menu px-4 py-6" onClick={(e) => { if ((e.target as Element).closest('a')) setMobileOpen(false) }}>
            <ul className="flex flex-col gap-[14.6px] text-base leading-[1.4]">
              <li>
                <button type="button" aria-expanded={mobileSub === 'home'} aria-controls="m-nav-home" onClick={() => setMobileSub((s) => (s === 'home' ? null : 'home'))} className="flex items-center gap-[5px] text-navlink">
                  Home <Chevron open={mobileSub === 'home'} />
                </button>
                {mobileSub === 'home' && (
                  <div id="m-nav-home" className="mt-2 flex flex-col gap-2 pl-3 font-normal">
                    <a href="/" className="text-ink">Home V1</a>
                    <a href="#" className="text-body">Home V2</a>
                  </div>
                )}
              </li>
              <li>
                <button type="button" aria-expanded={mobileSub === 'pages'} aria-controls="m-nav-pages" onClick={() => setMobileSub((s) => (s === 'pages' ? null : 'pages'))} className="flex items-center gap-[5px] text-navlink">
                  Pages <Chevron open={mobileSub === 'pages'} />
                </button>
                {mobileSub === 'pages' && (
                  <div id="m-nav-pages" className="mt-2 flex flex-col gap-2 pl-3 font-normal">
                    {[...pagesCol, ...innerCol, { label: '404', href: '#' }].map((l) => (
                      <a key={l.label} href={l.href} className="text-body">{l.label}</a>
                    ))}
                  </div>
                )}
              </li>
              <li><a href="#features">Features</a></li>
              <li><a href="#">Company</a></li>
              <li><a href="#">Resources</a></li>
            </ul>
            <div className="mt-[17px] flex gap-4">
              <a href="#" className="flex h-11 items-center rounded-btn bg-surface px-4">Pricing</a>
              <a href="#" className="flex h-11 items-center rounded-btn bg-surface px-4">Contact</a>
            </div>
          </div>
          </div>
        </div>
      </nav>
    </header>
  )
}
