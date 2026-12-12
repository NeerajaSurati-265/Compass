import { motion, useInView } from 'motion/react'
import { useRef, type ReactNode } from 'react'
import type { TryTarget } from './AboutModal'

/** Features as a bento grid. Each card has a tiny live preview and jumps to that feature. */
export function Bento({ onOpen, images }: { onOpen: (t: TryTarget) => void; images: string[] }) {
  const img = (i: number) => images[i % Math.max(images.length, 1)]
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:grid-rows-[repeat(3,minmax(11rem,auto))]">
      <Card n={1} title="Swipe quiz" line="Eight cards and a budget. Right if it's you." onClick={() => onOpen('quiz')}
        className="col-span-2 lg:row-span-2">
        <SwipePreview />
      </Card>
      <Card n={2} title="Ask your skin" line="Hinglish welcome." onClick={() => onOpen('chat')}>
        <ChatPreview />
      </Card>
      <Card n={3} title="Mood & weather" line="Humid, cold, travel, lazy." onClick={() => onOpen('modes')}>
        <WeatherPreview />
      </Card>
      <Card n={4} title="Routine shelf" line="Products drop in, step by step." onClick={() => onOpen('shelf')}
        className="col-span-2">
        <ShelfPreview images={[img(0), img(1), img(2), img(3)]} />
      </Card>
      <Card n={5} title="Glow-up timeline" line="Weeks 1 → 8, no promises." onClick={() => onOpen('timeline')}>
        <TimelinePreview />
      </Card>
      <Card n={6} title="Share card" line="Download or share." onClick={() => onOpen('share')}>
        <SharePreview />
      </Card>
      <Card n={7} title="Guided tour" line="Let the little compass show you around." onClick={() => onOpen('tour')}
        className="col-span-2">
        <MascotPreview />
      </Card>
    </div>
  )
}

function Card({ n, title, line, onClick, className = '', children }: {
  n: number; title: string; line: string; onClick: () => void; className?: string; children: ReactNode
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const inView = useInView(ref, { margin: '-40px' })
  return (
    <motion.button ref={ref} onClick={onClick} data-play={inView}
      whileHover={{ y: -4 }} whileTap={{ scale: 0.98 }}
      className={`group relative flex min-h-44 flex-col justify-between overflow-hidden rounded-3xl border border-line bg-surface p-4 text-left
        transition-colors hover:border-accent/60 ${className}`}>
      <div className="flex flex-1 items-center justify-center py-2" aria-hidden="true">{children}</div>
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-semibold">{title}</p>
          <span className="label-num">{String(n).padStart(2, '0')}</span>
        </div>
        <p className="text-sm text-muted">{line} <span className="text-accent-ink transition-transform group-hover:translate-x-1">→</span></p>
      </div>
    </motion.button>
  )
}

function SwipePreview() {
  return (
    <div className="relative h-36 w-28 lg:h-52 lg:w-40">
      <div className="absolute inset-0 translate-x-2 rotate-6 rounded-2xl border border-line bg-raised" />
      <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-line bg-ink p-2 text-center"
        style={{ animation: 'swipe-demo 4.5s ease-in-out infinite' }}>
        <span className="text-3xl lg:text-5xl">💧</span>
        <span className="mt-1 font-serif text-sm lg:text-lg">Oily by noon</span>
      </div>
    </div>
  )
}

function ChatPreview() {
  return (
    <div className="w-full space-y-2 text-xs">
      <div className="overflow-hidden whitespace-nowrap rounded-xl bg-raised px-2 py-1.5"
        style={{ animation: 'type-demo 3s steps(22) infinite alternate' }}>mera T-zone oily hai…</div>
      <div className="flex flex-wrap gap-1">
        <span className="rounded-full border border-accent/60 px-2 py-0.5">oiliness</span>
        <span className="rounded-full border border-sage/60 px-2 py-0.5 text-sage-ink">combo</span>
      </div>
    </div>
  )
}

function WeatherPreview() {
  return (
    <div className="h-12 overflow-hidden text-4xl leading-[3rem]">
      <div style={{ animation: 'cycle-demo 6s ease-in-out infinite' }}>
        <div>☁️</div><div>🧣</div><div>🧳</div><div>🛋️</div>
      </div>
    </div>
  )
}

function ShelfPreview({ images }: { images: (string | undefined)[] }) {
  return (
    <div className="w-full max-w-sm">
      <div className="flex justify-around px-2">
        {images.map((src, i) => (
          <div key={i} className="size-12 overflow-hidden rounded-xl bg-tile lg:size-16"
            style={{ animation: `drop-demo 4s ${i * 0.25}s ease-out infinite both` }}>
            {src && <img src={src} alt="" loading="lazy" className="size-full object-cover" />}
          </div>
        ))}
      </div>
      <div className="mt-1 h-2 rounded-full bg-wood" />
    </div>
  )
}

function TimelinePreview() {
  return (
    <div className="w-full px-1">
      <div className="relative h-2 rounded-full bg-raised">
        <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
          style={{ animation: 'tick-demo 6s steps(1) infinite' }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted"><span>1</span><span>2</span><span>4</span><span>8</span></div>
    </div>
  )
}

function SharePreview() {
  return (
    <div className="bob w-24 rounded-xl border border-line bg-ink p-2 text-[10px] leading-tight">
      <p className="font-serif text-xs">My Compass ✨</p>
      <p className="mt-1 text-muted">01 Face wash</p>
      <p className="text-muted">02 Serum</p>
      <p className="text-muted">03 SPF 50</p>
    </div>
  )
}

function MascotPreview() {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 64 64" className="bob size-16">
        <circle cx="32" cy="32" r="28" fill="#1C1C1F" stroke="#FF9F6E" strokeWidth="2.5" />
        <path d="M32 12 L35.5 28 L32 31 L28.5 28 Z" fill="#FF9F6E" />
        <circle cx="23" cy="31" r="2.6" fill="#F4EFE9" /><circle cx="41" cy="31" r="2.6" fill="#F4EFE9" />
        <path d="M27 39 Q32 43 37 39" fill="none" stroke="#F4EFE9" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className="rounded-2xl border border-line bg-raised px-3 py-2 text-sm">Want a quick tour?</span>
    </div>
  )
}
