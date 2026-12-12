import { MotionConfig } from 'motion/react'
import { useEffect, useState } from 'react'
import { Footer } from './components/Footer'
import { LoadingLines, WakingNote } from './components/LoadingLines'
import { Button } from './components/Button'
import { ApiError, buildRoutine, health, onWakingChange } from './lib/api'
import { Chat } from './pages/Chat'
import { Landing } from './pages/Landing'
import { Quiz } from './pages/Quiz'
import { Routine } from './pages/Routine'
import { EMPTY_PROFILE, type Mode, type RoutineOut, type SkinProfile } from './types'

type View = 'landing' | 'quiz' | 'chat' | 'loading' | 'routine' | 'error'

export default function App() {
  const [view, setView] = useState<View>('landing')
  const [quizProfile, setQuizProfile] = useState<SkinProfile | null>(null)
  const [profile, setProfile] = useState<SkinProfile>(EMPTY_PROFILE)
  const [text, setText] = useState('')
  const [routine, setRoutine] = useState<RoutineOut | null>(null)
  const [mode] = useState<Mode>('default')
  const [error, setError] = useState<string | null>(null)
  const [waking, setWaking] = useState(false)
  const [shelfKey, setShelfKey] = useState('0')

  // Warm the Render instance as soon as the page opens.
  useEffect(() => { health().catch(() => { /* the first real call will retry */ }) }, [])
  useEffect(() => onWakingChange(setWaking), [])
  useEffect(() => { window.scrollTo({ top: 0 }) }, [view])

  async function build(p: SkinProfile, m: Mode = mode) {
    setProfile(p)
    setView('loading')
    setError(null)
    try {
      const r = await buildRoutine(p, m, text)
      setRoutine(r)
      setShelfKey(String(Date.now()))
      setView('routine')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')
      setView('error')
    }
  }

  function restart() {
    setQuizProfile(null); setProfile(EMPTY_PROFILE); setText(''); setRoutine(null); setView('landing')
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh">
        <header className="mx-auto flex max-w-xl items-center justify-between px-5 py-4">
          <button onClick={() => setView('landing')} className="flex min-h-11 items-center gap-2 text-left"
            aria-label="Compass home">
            <img src="/favicon.svg" alt="" className="size-9" />
            <span className="leading-tight">
              <span className="block text-lg font-extrabold">Compass</span>
              <span className="block text-xs text-muted">a routine finder concept for Pilgrim</span>
            </span>
          </button>
        </header>

        {waking && view !== 'loading' && <div className="mx-auto mb-3 flex max-w-md justify-center px-5"><WakingNote /></div>}

        <main>
          {view === 'landing' && <Landing onQuiz={() => setView('quiz')} onChat={() => setView('chat')} />}
          {view === 'quiz' && (
            <Quiz onSkip={() => setView('chat')}
              onDone={(p) => { setQuizProfile(p); setProfile(p); setView('chat') }} />
          )}
          {view === 'chat' && (
            <Chat quizProfile={quizProfile} profile={profile} text={text} onText={setText}
              onProfile={setProfile} onBuild={(p) => build(p)} onBack={() => setView(quizProfile ? 'quiz' : 'landing')} />
          )}
          {view === 'loading' && <LoadingLines waking={waking} />}
          {view === 'error' && (
            <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-10 text-center">
              <p className="text-4xl" aria-hidden="true">🫠</p>
              <p role="alert" className="font-semibold">{error}</p>
              <div className="flex gap-3">
                <Button onClick={() => build(profile)}>Try again</Button>
                <Button variant="secondary" onClick={() => setView('chat')}>Back</Button>
              </div>
            </div>
          )}
          {view === 'routine' && routine && (
            <Routine routine={routine} shelfKey={shelfKey} onEdit={() => setView('chat')} onRestart={restart} />
          )}
        </main>

        <Footer />
      </div>
    </MotionConfig>
  )
}
