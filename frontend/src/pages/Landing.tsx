import { motion } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import type { TryTarget } from '../components/AboutModal'
import { Bento } from '../components/Bento'
import { Blobs } from '../components/Blobs'
import { Button } from '../components/Button'
import { GiantWord } from '../components/GiantWord'
import { BigCompass } from '../components/hero/BigCompass'
import { Collage, type CollageItem } from '../components/hero/Collage'
import { Marquee } from '../components/Marquee'
import { Reveal } from '../components/Reveal'
import type { Product } from '../types'

const HOW = [
  { title: 'Swipe or chat', line: 'Take the 8-card swipe quiz, or just describe your skin in your own words.' },
  { title: 'Your skin profile', line: 'AI turns your answers into skin type, concerns and budget you can see and edit.' },
  { title: "Picks from Pilgrim's catalog", line: 'Only real Pilgrim products, checked in code, never invented.' },
  { title: 'Your routine', line: 'An AM/PM shelf where every product explains why it’s there for you.' },
]

const FAQ = [
  { q: 'Is this official?', a: 'No. Compass is an independent concept prototype imagined as an addition to Pilgrim’s site. It is not an official Pilgrim product. Product names, prices and links come from Pilgrim’s public store.' },
  { q: 'Is it medical advice?', a: 'No. Compass suggests everyday skincare only. Patch-test new products, and see a dermatologist for persistent or severe skin issues. If you mention things like bleeding, infection or a sudden rash, Compass shows a dermatologist notice and only a gentle basic routine.' },
  { q: 'How does the AI pick products?', a: 'Your words become a skin profile. Compass pre-filters Pilgrim’s catalog to matching products within your budget, and the AI may only choose from that list. Every pick is checked against the catalog in code, the total is checked against your budget, and if anything fails a rule-based backup routine takes over.' },
]

// Playful die-cut stickers scattered over the hero. Desktop shows all, phones the first two.
const STICKERS = [
  { text: 'Sunscreen skipper', cls: 'left-[3%] top-[3%] md:left-[30%] md:top-[14%] -rotate-6 bg-peach text-on-accent' },
  { text: 'Night owl skin 🦉', cls: 'right-[1%] top-[21%] md:right-[27%] md:top-[12%] rotate-3 bg-sage text-on-accent' },
  { text: 'Humid Mumbai ☁️', cls: 'hidden md:block right-[29%] top-[88%] rotate-6 bg-tile text-on-accent' },
  { text: 'Exam-week glow ✨', cls: 'hidden md:block left-[29%] top-[90%] -rotate-3 bg-tile text-on-accent' },
]

export function Landing({ onQuiz, onChat, onTry, mascot, products, collage }: {
  onQuiz: () => void
  onChat: () => void
  onTry: (t: TryTarget) => void
  mascot?: ReactNode
  products: Product[]
  collage: CollageItem[]
}) {
  const heroRef = useRef<HTMLElement>(null)
  const startRef = useRef<HTMLButtonElement>(null)
  const [pointAtStart, setPointAtStart] = useState(false)

  return (
    <div className="relative">
      {/* Hero: fills the first screen, product photos float around the headline */}
      <section ref={heroRef} className="relative isolate flex min-h-[calc(100svh-4rem)] items-center overflow-hidden px-5 py-10">
        <Blobs />
        <Collage items={collage} boundsRef={heroRef} />
        {STICKERS.map((s) => (
          <motion.span key={s.text} drag dragSnapToOrigin dragElastic={0.5} whileDrag={{ scale: 1.1 }} aria-hidden="true"
            className={`absolute z-20 cursor-grab touch-none rounded-full px-3 py-1.5 text-sm font-semibold
              ring-1 ring-on-accent/10 shadow-[0_0_0_3px_var(--color-ink),var(--shadow-photo)] active:cursor-grabbing ${s.cls}`}>
            {s.text}
          </motion.span>
        ))}

        <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center gap-5 rounded-[2.5rem] px-2 py-6 text-center
          [background:radial-gradient(ellipse_at_center,var(--scrim)_45%,var(--scrim-edge)_70%,transparent_85%)]">
          <BigCompass target={startRef} pointAtTarget={pointAtStart} />
          <p className="label-num">A skincare routine finder · concept for Pilgrim</p>
          <h1 className="display text-[clamp(2.6rem,11vw,5.5rem)]">
            Find your skin's <em>compass</em> in 60 seconds
          </h1>
          <p className="max-w-md text-lg text-muted">
            Swipe a quick quiz or just tell us how your skin feels. Compass builds a morning and night routine from
            Pilgrim's catalog, within your budget, and explains every pick.
          </p>
          <div className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
            <Button ref={startRef} data-tour="quiz" onClick={onQuiz} className="w-full text-lg"
              onHoverStart={() => setPointAtStart(true)} onHoverEnd={() => setPointAtStart(false)}
              onFocus={() => setPointAtStart(true)} onBlur={() => setPointAtStart(false)}>
              Start: swipe quiz →
            </Button>
            <Button data-tour="chat-entry" variant="secondary" onClick={onChat} className="w-full text-lg">
              Just tell me
            </Button>
          </div>
          {mascot}
        </div>
      </section>

      <Marquee products={products} />

      {/* How it works */}
      <section id="how" className="relative isolate mx-auto max-w-6xl px-5 py-10 lg:grid lg:grid-cols-[1fr_1.3fr] lg:gap-12">
        <Reveal>
          <p className="label-num">How it works</p>
          <h2 className="display mt-2 text-[clamp(2.4rem,7vw,4.5rem)]">Four steps, <em>zero</em> guesswork</h2>
        </Reveal>
        <ol className="mt-6 flex flex-col lg:mt-0">
          {HOW.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 0.05} className="grid grid-cols-[3.5rem_1fr] gap-2 border-b border-line py-4">
                <span className="display text-3xl text-accent-ink">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <span className="block text-lg font-semibold">{s.title}</span>
                  <span className="block text-muted">{s.line}</span>
                </span>
            </Reveal>
          ))}
        </ol>
      </section>

      <GiantWord word="GLOW" />

      {/* Features as a bento grid */}
      <section id="features" className="relative isolate mx-auto max-w-6xl px-5 py-10">
        <Blobs variant={1} />
        <Reveal>
          <p className="label-num">Features</p>
          <h2 className="display mt-2 text-[clamp(2.4rem,7vw,4.5rem)]">Made to be <em>explored</em></h2>
        </Reveal>
        <div className="mt-6"><Bento onOpen={onTry} images={collage.map((c) => c.image)} /></div>
      </section>

      <GiantWord word="ROUTINE" align="right" />

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-6xl px-5 py-10 lg:grid lg:grid-cols-[1fr_1.3fr] lg:gap-12">
        <Reveal>
          <p className="label-num">FAQ</p>
          <h2 className="display mt-2 text-[clamp(2.4rem,7vw,4.5rem)]">Good <em>questions</em></h2>
        </Reveal>
        <div className="mt-4 flex flex-col lg:mt-0">
          {FAQ.map((f) => (
            <Reveal key={f.q}>
              <details className="group border-b border-line py-2">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                  {f.q}
                  <span className="text-2xl text-accent-ink transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="pb-4 text-muted">{f.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      <GiantWord word="COMPASS" />
    </div>
  )
}
