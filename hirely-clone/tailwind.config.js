/** @type {import('tailwindcss').Config} */
// Tokens from REFERENCE.md §1. Breakpoints: base = phone (<=809),
// md = tablet (810-1199), lg = desktop (>=1200). sm (640) is the
// in-phone component breakpoint where H1 grows from 40 to 70px.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '640px', md: '810px', lg: '1200px' },
    extend: {
      colors: {
        ink: '#1C2035',
        body: '#5F616C',
        muted: '#91939F',
        navlink: '#222222',
        accent: '#A4FF79',
        pale: '#DDFFCD',
        surface: '#F9F9F9',
        menu: '#E7E8EF',
        dropdown: { DEFAULT: '#000000', head: '#F0F0F0', link: '#A5A5A5', tile: '#252525' },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        quote: ['var(--font-quote)'],
      },
      maxWidth: { container: '1310px', features: '1320px' },
      borderRadius: { btn: '10px', card: '20px', box: '16px', cta: '40px', badge: '6px' },
      boxShadow: {
        soft: '0 14px 20px 0 rgba(28,32,53,0.06)',
        mock: '0 -46px 80px 0 rgba(28,32,53,0.10)',
        'mock-phone': '0 5px 80px 0 rgba(28,32,53,0.10)',
      },
    },
  },
  plugins: [],
}
