import { AnimatePresence, motion } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

/** Where a step's target lives, so the app can show the right screen first. */
export type TourScreen = 'landing' | 'chat' | 'routine'

export interface TourStepDef {
  target: string          // matches data-tour="…"
  screen: TourScreen
  title: string
  body: string
}

export const TOUR_STEPS: TourStepDef[] = [
  { target: 'quiz', screen: 'landing', title: 'Swipe quiz', body: 'Eight quick cards. Swipe right for "that\'s me", left for "not me".' },
  { target: 'chat', screen: 'chat', title: 'Ask your skin', body: 'Or skip the quiz and just describe your skin. Hinglish works too!' },
  { target: 'chips', screen: 'chat', title: 'Your skin profile', body: 'The AI turns your words into tags. Tap × on anything that isn\'t you.' },
  { target: 'ampm', screen: 'routine', title: 'Morning & night', body: 'Flip between your AM and PM routines.' },
  { target: 'product', screen: 'routine', title: 'Tap a product', body: 'See why it was picked for you, how to use it, and a link to Pilgrim.' },
  { target: 'new-launch', screen: 'routine', title: 'Try something new', body: 'One new Pilgrim launch that suits your skin. An optional extra, never part of your total.' },
  { target: 'timeline', screen: 'routine', title: 'Glow-up timeline', body: 'Slide through weeks 1 → 8 for realistic expectations and a tip.' },
  { target: 'modes', screen: 'routine', title: 'Mood & weather', body: 'Humid, cold, travel or lazy day? Your routine adapts. Try "Use my weather".' },
  { target: 'share', screen: 'routine', title: 'Share card', body: 'Download a pretty card or share the link. No personal data in it.' },
  { target: 'help', screen: 'routine', title: 'Need me again?', body: 'Tap "?" any time to replay this tour or read how Compass works.' },
]

export interface TourState {
  active: boolean
  index: number
  start: () => void
}

const TourContext = createContext<TourState | null>(null)

export function useTour(): TourState {
  const ctx = useContext(TourContext)
  if (!ctx) throw new Error('useTour must be used inside TourProvider')
  return ctx
}

/** Owns the tour's state and renders the spotlight. The app switches screens through onStep. */
export function TourProvider({ children, onStart, onStep, onEnd }: {
  children: ReactNode | ((tour: TourState) => ReactNode)
  onStart: () => Promise<void> | void
  onStep: (step: TourStepDef) => void
  onEnd: () => void
}) {
  const [active, setActive] = useState(false)
  const [index, setIndex] = useState(0)

  const start = useCallback(async () => {
    await onStart()
    setIndex(0)
    setActive(true)
  }, [onStart])

  useEffect(() => { if (active) onStep(TOUR_STEPS[index]) }, [active, index, onStep])

  const end = useCallback(() => { setActive(false); onEnd() }, [onEnd])

  const value = useMemo(() => ({ active, index, start }), [active, index, start])
  return (
    <TourContext.Provider value={value}>
      {typeof children === 'function' ? children(value) : children}
      <AnimatePresence>
        {active && (
          <TourStep key="tour" index={index} onBack={() => setIndex((i) => Math.max(0, i - 1))}
            onNext={() => (index + 1 >= TOUR_STEPS.length ? end() : setIndex(index + 1))} onSkip={end} />
        )}
      </AnimatePresence>
    </TourContext.Provider>
  )
}

const PAD = 8
const GAP = 14
const EDGE = 16
const HELP_CLEARANCE = 88   // keep the tooltip above the floating "?" button

/** One spotlighted step: dims the page, outlines the target and shows a tooltip. */
function TourStep({ index, onNext, onBack, onSkip }: {
  index: number
  onNext: () => void
  onBack: () => void
  onSkip: () => void
}) {
  const step = TOUR_STEPS[index]
  const [rect, setRect] = useState<DOMRect | null>(null)
  const [tipPos, setTipPos] = useState<{ top: number; left: number } | null>(null)
  const tipRef = useRef<HTMLDivElement>(null)

  // Wait for the target to render (the screen may have just changed), scroll to it, then track it.
  useEffect(() => {
    let frame = 0
    let tries = 0
    let el: Element | null = null
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const measure = () => { if (el) setRect(el.getBoundingClientRect()) }
    const find = () => {
      el = document.querySelector(`[data-tour="${step.target}"]`)
      if (!el && tries++ < 120) { frame = requestAnimationFrame(find); return }
      if (el) { el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); measure() }
    }
    setRect(null)
    find()
    const timer = setInterval(measure, 150)   // follows animations and smooth scrolling
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      cancelAnimationFrame(frame)
      clearInterval(timer)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [step.target])

  // Place the tooltip below the target if it fits, else above, else pinned near the bottom.
  useLayoutEffect(() => {
    const tip = tipRef.current
    if (!tip) return
    const vw = window.innerWidth
    const vh = window.innerHeight
    const h = tip.offsetHeight
    const w = tip.offsetWidth
    let top = vh - HELP_CLEARANCE - h
    let left = (vw - w) / 2
    if (rect) {
      if (rect.bottom + PAD + GAP + h < vh - HELP_CLEARANCE) top = rect.bottom + PAD + GAP
      else if (rect.top - PAD - GAP - h > EDGE) top = rect.top - PAD - GAP - h
      left = Math.min(Math.max(EDGE, rect.left + rect.width / 2 - w / 2), vw - w - EDGE)
    }
    setTipPos({ top: Math.max(EDGE, top), left })
  }, [rect, index])

  useEffect(() => { tipRef.current?.focus() }, [index])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip()
      if (e.key === 'ArrowRight') onNext()
      if (e.key === 'ArrowLeft') onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onNext, onBack, onSkip])

  const label = `${String(index + 1).padStart(2, '0')} / ${String(TOUR_STEPS.length).padStart(2, '0')}`

  return (
    <motion.div className="fixed inset-0 z-[80]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {/* blocks clicks on the page while touring */}
      <div className="absolute inset-0" aria-hidden="true" />
      {rect ? (
        <motion.div aria-hidden="true" className="pointer-events-none absolute rounded-2xl border-2 border-accent"
          style={{ boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.72)' }}
          animate={{ top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }}
          transition={{ type: 'spring', stiffness: 300, damping: 32 }} />
      ) : (
        <div className="absolute inset-0 bg-black/70" aria-hidden="true" />
      )}

      <div ref={tipRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tour-title"
        className="absolute w-[min(340px,calc(100vw-32px))] rounded-3xl border border-line bg-surface p-5 shadow-soft outline-none"
        style={{ top: tipPos?.top ?? -9999, left: tipPos?.left ?? 0 }}>
        <p className="label-num">{label}</p>
        <h2 id="tour-title" className="display mt-1 text-2xl">{step.title}</h2>
        <p className="mt-2 text-muted">{step.body}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button onClick={onSkip} className="min-h-11 px-2 text-muted underline-offset-4 hover:underline">Skip</button>
          <div className="flex gap-2">
            <button onClick={onBack} disabled={index === 0}
              className="min-h-11 rounded-full border border-line px-4 font-semibold disabled:opacity-40">Back</button>
            <button onClick={onNext} className="min-h-11 rounded-full bg-accent px-5 font-semibold text-on-accent">
              {index + 1 === TOUR_STEPS.length ? 'Done ✨' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
