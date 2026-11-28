import { Navbar } from './components/Navbar'
import { Hero } from './components/Hero'
import { Benefits } from './components/Benefits'
import { KeyFeatures } from './components/KeyFeatures'
import { Author } from './components/Author'
import { AppSection } from './components/AppSection'
import { Brand } from './components/Brand'
import { ExtraFeatures } from './components/ExtraFeatures'
import { FAQ } from './components/FAQ'
import { CTA } from './components/CTA'
import { Footer } from './components/Footer'

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Benefits />
        <KeyFeatures />
        <Author />
        <AppSection />
        <Brand />
        <ExtraFeatures />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </>
  )
}
