import { MotionConfig } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from './lib/motion'
import { AboutModal, type TryTarget } from './components/AboutModal'
import { Button } from './components/Button'
import { Footer } from './components/Footer'
import { GlowTimeline } from './components/GlowTimeline'
import { Header } from './components/Header'
import { HelpButton } from './components/HelpButton'
import { NewLaunchWidget } from './components/NewLaunchWidget'
import { LoadingLines, WakingNote } from './components/LoadingLines'
import { Mascot } from './components/Mascot'
import { ModeChips } from './components/ModeChips'
import { MoodEffects } from './components/MoodEffects'
import { SkyScene } from './components/SkyScene'
import type { CollageItem } from './components/hero/Collage'
import { ShareCard } from './components/ShareCard'
import { Toast } from './components/Toast'
import { TourProvider, type TourScreen, type TourStepDef } from './components/Tour'
import demoRoutineJson from './data/demoRoutine.json'
import { ApiError, buildRoutine, getDemoRoutine, getProducts, health, onWakingChange } from './lib/api'
import { ExplorerProvider, useExplorer } from './lib/explorer'
import { getItem, setItem, TOUR_DONE_KEY } from './lib/storage'
import { Chat } from './pages/Chat'
import { Landing } from './pages/Landing'
import { Quiz } from './pages/Quiz'
import { Routine, type TimeOfDay } from './pages/Routine'
import { EMPTY_PROFILE, type Mode, type Product, type RoutineOut, type SkinProfile } from './types'

type View = 'landing' | 'quiz' | 'chat' | 'loading' | 'routine' | 'error'

// Same profile the backend uses for GET /routine/demo (backend/app/fallback.py DEMO_PROFILE).
const DEMO_PROFILE: SkinProfile = {
  skin_type: 'combination', concerns: ['dullness', 'oiliness'], sensitivity: 'low', notes: null, needs_dermatologist: false,
  budget_inr: null,
}
const BUNDLED_DEMO = demoRoutineJson as RoutineOut
// Photos for the hero collage until GET /products answers (the server may still be waking up).
const DEMO_COLLAGE: CollageItem[] = [...BUNDLED_DEMO.am, ...BUNDLED_DEMO.pm]
  .filter((s, i, all) => s.image && all.findIndex((o) => o.product_id === s.product_id) === i)
  .map((s) => ({ name: s.name, image: s.image }))

/** Demo routine for the tour and "Try it" links: from the API, or the bundled copy if that fails. */
async function loadDemo(): Promise<RoutineOut> {
  try { return await getDemoRoutine() } catch { return BUNDLED_DEMO }
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ExplorerProvider>
        <Compass />
      </ExplorerProvider>
    </MotionConfig>
  )
}

function Compass() {
  const explorer = useExplorer()
  const [view, setView] = useState<View>('landing')
  const [quizProfile, setQuizProfile] = useState<SkinProfile | null>(null)
  const [profile, setProfile] = useState<SkinProfile>(EMPTY_PROFILE)
  const [text, setText] = useState('')
  const [routine, setRoutine] = useState<RoutineOut | null>(null)
  const [mode, setMode] = useState<Mode>('default')
  const [error, setError] = useState<string | null>(null)
  const [waking, setWaking] = useState(false)
  const [shelfKey, setShelfKey] = useState('0')
  const [modeBusy, setModeBusy] = useState(false)
  const [modeError, setModeError] = useState<string | null>(null)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [offerTour, setOfferTour] = useState(() => !getItem(TOUR_DONE_KEY))
  // While the tour runs it shows its own screens with the demo routine; the user's state is untouched.
  const [tour, setTour] = useState<{ screen: TourScreen; routine: RoutineOut } | null>(null)
  const pendingScroll = useRef<string | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [time, setTime] = useState<TimeOfDay>('am')

  // Warm the Render instance as soon as the page opens (long timeout: free tier sleeps),
  // then load the catalog for the hero collage and the marquee.
  useEffect(() => {
    health().catch(() => { /* the first real call retries */ })
      .finally(() => getProducts().then(setProducts).catch(() => { /* demo photos stay */ }))
  }, [])
  const collage: CollageItem[] = products.length
    ? products.filter((p) => p.image).map((p) => ({ name: p.name, image: p.image }))
    : DEMO_COLLAGE
  useEffect(() => onWakingChange(setWaking), [])

  const screen = tour?.screen ?? view
  useDayNightTheme(screen === 'routine' && time === 'pm' ? 'dark' : 'light')
  useEffect(() => {
    if (tour) return
    if (pendingScroll.current) {
      const id = pendingScroll.current
      pendingScroll.current = null
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 350)
    } else {
      window.scrollTo({ top: 0 })
    }
  }, [screen, tour])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600)
  }, [])

  // Explorer badge: celebrate once when every feature has been tried.
  const celebrated = useRef(false)
  useEffect(() => {
    if (explorer.isExplorer && !celebrated.current) {
      celebrated.current = true
      showToast('🧭 Explorer badge unlocked! You tried everything.')
    }
  }, [explorer.isExplorer, showToast])

  async function build(p: SkinProfile) {
    setProfile(p)
    setView('loading')
    setError(null)
    setModeError(null)
    try {
      const r = await buildRoutine(p, mode, text)
      setRoutine(r)
      setShelfKey(String(Date.now()))
      setView('routine')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')
      setView('error')
    }
  }

  async function changeMode(m: Mode) {
    setMode(m)
    setModeBusy(true)
    setModeError(null)
    explorer.mark('mode')
    try {
      const r = await buildRoutine(profile, m, text)
      setRoutine(r)
      setShelfKey(String(Date.now()))
    } catch (e) {
      setModeError(e instanceof ApiError ? e.message : 'Could not update the routine. Please try again.')
    } finally {
      setModeBusy(false)
    }
  }

  function restart() {
    setQuizProfile(null); setProfile(EMPTY_PROFILE); setText(''); setRoutine(null); setMode('default'); setView('landing')
  }

  function goToSection(id: string) {
    if (view === 'landing') document.getElementById(id)?.scrollIntoView({ block: 'start' })
    else { pendingScroll.current = id; setView('landing') }
  }

  async function ensureRoutine(): Promise<void> {
    if (routine) return
    const demo = await loadDemo()
    setProfile(DEMO_PROFILE)
    setRoutine(demo)
    setShelfKey(String(Date.now()))
  }

  async function tryFeature(t: TryTarget, startTour: () => void) {
    setAboutOpen(false)
    if (t === 'tour') { startTour(); return }
    if (t === 'quiz' || t === 'chat') { setView(t); return }
    await ensureRoutine()
    pendingScroll.current = t
    if (view === 'routine') setTimeout(() => document.getElementById(t)?.scrollIntoView({ block: 'start' }), 350)
    setView('routine')
  }

  function openAbout() { setAboutOpen(true); explorer.mark('about') }

  // ---- Tour callbacks (stable so the tour doesn't re-run steps on every render)
  const onTourStart = useCallback(async () => {
    setAboutOpen(false)
    setOfferTour(false)
    setItem(TOUR_DONE_KEY, '1')
    setTour({ screen: 'landing', routine: await loadDemo() })
  }, [])
  const onTourStep = useCallback((step: TourStepDef) => {
    setTour((t) => (t ? { ...t, screen: step.screen } : t))
  }, [])
  const onTourEnd = useCallback(() => {
    setTour(null)
    explorer.mark('tour')
  }, [explorer])

  function dismissTourOffer() { setOfferTour(false); setItem(TOUR_DONE_KEY, '1') }

  const shownRoutine = tour ? tour.routine : routine

  return (
    <TourProvider onStart={onTourStart} onStep={onTourStep} onEnd={onTourEnd}>
      {(tourApi) => (
        <div className="min-h-dvh">
          <Header explorer={explorer.isExplorer} onHome={() => setView('landing')} items={[
            { label: 'How it works', onSelect: () => goToSection('how') },
            { label: 'Features', onSelect: () => goToSection('features') },
            { label: 'FAQ', onSelect: () => goToSection('faq') },
            { label: 'About Compass', onSelect: openAbout },
            { label: 'Replay tour', onSelect: tourApi.start },
            { label: 'Start over', onSelect: restart },
          ]} />

          {waking && screen !== 'loading' && (
            <div className="mx-auto mt-3 flex max-w-md justify-center px-5"><WakingNote /></div>
          )}

          {screen === 'routine' && shownRoutine && <SkyScene time={time} />}
          {screen === 'routine' && shownRoutine && !tour && <MoodEffects mode={mode} />}

          <main className="pt-2">
            {screen === 'landing' && (
              <Landing onQuiz={() => setView('quiz')} onChat={() => setView('chat')}
                onTry={(t) => tryFeature(t, tourApi.start)} products={products} collage={collage}
                mascot={<Mascot offerTour={offerTour && !tour} onShowMe={tourApi.start} onExplore={dismissTourOffer} />} />
            )}
            {screen === 'quiz' && (
              <Quiz onSkip={() => setView('chat')}
                onDone={(p) => { setQuizProfile(p); setProfile(p); explorer.mark('quiz'); setView('chat') }} />
            )}
            {screen === 'chat' && (tour ? (
              <Chat quizProfile={null} profile={DEMO_PROFILE} text="" onText={() => {}} onProfile={() => {}}
                onBuild={() => {}} onBack={() => {}} />
            ) : (
              <Chat quizProfile={quizProfile} profile={profile} text={text} onText={setText} onProfile={setProfile}
                onBuild={build} onRead={() => explorer.mark('chat')} onBack={() => setView(quizProfile ? 'quiz' : 'landing')} />
            ))}
            {screen === 'loading' && <LoadingLines waking={waking} />}
            {screen === 'error' && (
              <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-14 text-center">
                <p className="display text-4xl">Oops, a <em>hiccup</em></p>
                <p role="alert" className="text-muted">{error}</p>
                <div className="flex gap-3">
                  <Button onClick={() => build(profile)}>Try again</Button>
                  <Button variant="secondary" onClick={() => setView('chat')}>Back</Button>
                </div>
              </div>
            )}
            {screen === 'routine' && !shownRoutine && (
              <div className="mx-auto max-w-md px-5 py-14 text-center">
                <p className="display text-3xl">Your shelf is <em>waiting</em> ✨</p>
                <Button className="mt-6" onClick={() => setView('landing')}>Find my routine</Button>
              </div>
            )}
            {screen === 'routine' && shownRoutine && (
              <Routine routine={shownRoutine} shelfKey={tour ? 'tour' : shelfKey} time={time} onTime={setTime} showNewLaunch={tour ? true : mode !== 'lazy'}
                celebrate={!tour}
                busy={modeBusy && !tour ? <LoadingLines waking={waking} /> : undefined}
                onEdit={() => setView('chat')} onRestart={restart} onOpenProduct={() => explorer.mark('product')}>
                <GlowTimeline key={tour ? 'tour' : shelfKey} stops={shownRoutine.timeline} onUse={() => explorer.mark('timeline')} />
                <ModeChips mode={tour ? 'default' : mode} busy={modeBusy} onChange={changeMode} />
                {modeError && <p role="alert" className="rounded-2xl border border-accent bg-accent-soft px-4 py-3">{modeError}</p>}
                <ShareCard routine={shownRoutine} concerns={tour ? DEMO_PROFILE.concerns : profile.concerns}
                  onShared={() => explorer.mark('share')} onToast={showToast} />
              </Routine>
            )}
          </main>

          <Footer />
          <HelpButton onTour={tourApi.start} onAbout={openAbout} forceShow={tourApi.active} />
          <NewLaunchWidget products={products} hidden={tourApi.active || aboutOpen}
            profile={profile.concerns.length ? profile : null} pick={routine?.new_launch} />
          <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} onTry={(t) => tryFeature(t, tourApi.start)} />
          <Toast message={toast} />
        </div>
      )}
    </TourProvider>
  )
}

/**
 * Light by day, dark only for the night routine: one data-theme switch on <html> flips every colour token
 * (see index.css). Colours cross-fade for ~500ms unless the visitor prefers reduced motion.
 */
function useDayNightTheme(theme: 'light' | 'dark') {
  useEffect(() => {
    const root = document.documentElement
    if ((root.dataset.theme ?? 'light') === theme) return
    const animate = !prefersReducedMotion()
    if (animate) root.classList.add('theme-anim')
    root.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0A0A0B' : '#FBF8F3')
    if (!animate) return
    const t = setTimeout(() => root.classList.remove('theme-anim'), 600)
    return () => { clearTimeout(t); root.classList.remove('theme-anim') }
  }, [theme])
}
