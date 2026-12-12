import type { ReactNode } from 'react'
import { Button } from '../components/Button'
import { Reveal } from '../components/Reveal'

const HOW = [
  { title: 'Swipe or chat', line: 'Take the 8-card swipe quiz, or just describe your skin in your own words.' },
  { title: 'Your skin profile', line: 'AI turns your answers into skin type and concerns you can see and edit.' },
  { title: "Picks from Pilgrim's catalog", line: 'Only real Pilgrim products, checked in code, never invented.' },
  { title: 'Your routine', line: 'An AM/PM shelf where every product explains why it’s there for you.' },
]

const FEATURES = [
  { icon: '👆', title: 'Swipe quiz', line: 'Eight quick cards with a glowing jar that fills as you go.' },
  { icon: '💬', title: 'Ask your skin', line: 'Free text, Hinglish welcome. Tags you can remove.' },
  { icon: '🧴', title: 'Routine shelf', line: 'Products drop onto your shelf, step by step.' },
  { icon: '📈', title: 'Glow-up timeline', line: 'What to realistically expect in weeks 1 → 8.' },
  { icon: '☁️', title: 'Mood & weather', line: 'Humid, cold, travel or lazy day. Or use your weather.' },
  { icon: '✨', title: 'Share card', line: 'Download or share your routine. No personal data.' },
]

const FAQ = [
  { q: 'Is this official?', a: 'No. Compass is an independent concept prototype imagined as an addition to Pilgrim’s site. It is not an official Pilgrim product. Product names, prices and links come from Pilgrim’s public store.' },
  { q: 'Is it medical advice?', a: 'No. Compass suggests everyday skincare only. Patch-test new products, and see a dermatologist for persistent or severe skin issues. If you mention things like bleeding, infection or a sudden rash, Compass shows a dermatologist notice and only a gentle basic routine.' },
  { q: 'How does the AI pick products?', a: 'Your words become a skin profile. Compass pre-filters Pilgrim’s catalog to matching products, and the AI may only choose from that list. Every pick is checked against the catalog in code, unknown items are dropped, and if anything fails a rule-based backup routine takes over.' },
]

export function Landing({ onQuiz, onChat, mascot }: { onQuiz: () => void; onChat: () => void; mascot?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-5">
      {/* Hero */}
      <section className="flex flex-col gap-6 pb-16 pt-8">
        <Reveal>{mascot}</Reveal>
        <Reveal delay={0.05}>
          <p className="label-num">A skincare routine finder · concept</p>
          <h1 className="display mt-3 text-[clamp(2.75rem,12vw,4.5rem)]">
            Find your skin's <em>compass</em> in 60 seconds
          </h1>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="text-lg text-muted">
            Swipe a quick quiz or just tell us how your skin feels. Compass builds a morning and night routine from
            Pilgrim's catalog and explains every pick.
          </p>
        </Reveal>
        <Reveal delay={0.15} className="flex flex-col gap-3">
          <Button data-tour="quiz" onClick={onQuiz} className="w-full text-lg">Swipe quiz →</Button>
          <Button data-tour="chat-entry" variant="secondary" onClick={onChat} className="w-full text-lg">
            Just tell me about my skin
          </Button>
        </Reveal>
      </section>

      {/* How it works */}
      <section id="how" className="border-t border-line py-14">
        <Reveal><p className="label-num">How it works</p>
          <h2 className="display mt-2 text-4xl">Four steps, <em>zero</em> guesswork</h2></Reveal>
        <ol className="mt-8 flex flex-col">
          {HOW.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.05}>
              <li className="grid grid-cols-[3.5rem_1fr] gap-2 border-b border-line py-5">
                <span className="display text-3xl text-peach">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <span className="block text-lg font-semibold">{s.title}</span>
                  <span className="block text-muted">{s.line}</span>
                </span>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section id="features" className="py-14">
        <Reveal><p className="label-num">Features</p>
          <h2 className="display mt-2 text-4xl">Made to be <em>explored</em></h2></Reveal>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 2) * 0.05}>
              <div className="h-full rounded-3xl border border-line bg-surface p-5 transition-transform hover:-translate-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-2xl" aria-hidden="true">{f.icon}</span>
                  <span className="label-num">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <p className="mt-3 text-lg font-semibold">{f.title}</p>
                <p className="text-muted">{f.line}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-line py-14">
        <Reveal><p className="label-num">FAQ</p>
          <h2 className="display mt-2 text-4xl">Good <em>questions</em></h2></Reveal>
        <div className="mt-6 flex flex-col">
          {FAQ.map((f) => (
            <Reveal key={f.q}>
              <details className="group border-b border-line py-2">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                  {f.q}
                  <span className="text-2xl text-peach transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="pb-4 text-muted">{f.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  )
}
