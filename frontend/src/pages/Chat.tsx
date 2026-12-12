import { useState } from 'react'
import { Button } from '../components/Button'
import { ConcernChips } from '../components/ConcernChips'
import { DermNotice } from '../components/DermNotice'
import { ApiError, extractProfile } from '../lib/api'
import type { SkinProfile } from '../types'

const MAX = 500

export function Chat({ quizProfile, profile, text, onProfile, onText, onBuild, onBack }: {
  quizProfile: SkinProfile | null
  profile: SkinProfile
  text: string
  onProfile: (p: SkinProfile) => void
  onText: (t: string) => void
  onBuild: (p: SkinProfile) => void
  onBack: () => void
}) {
  const [readText, setReadText] = useState<string | null>(null)   // text the current chips came from
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const trimmed = text.trim()
  const dirty = trimmed.length > 0 && trimmed !== readText

  async function read(): Promise<SkinProfile | null> {
    setBusy(true); setError(null); setNote(null)
    try {
      const res = await extractProfile(trimmed, quizProfile)
      onProfile(res.profile)
      setReadText(trimmed)
      if (res.source === 'fallback') setNote("The AI couldn't read that just now, so Compass kept your quiz answers.")
      return res.profile
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')
      return null
    } finally {
      setBusy(false)
    }
  }

  async function build() {
    const p = dirty ? await read() : profile
    if (p) onBuild(p)
  }

  const hasProfile = profile.concerns.length > 0 || profile.skin_type !== null

  return (
    <section className="mx-auto flex max-w-md flex-col gap-5 px-5 pt-4">
      <div>
        <h1 className="text-3xl font-extrabold">Ask your skin 💬</h1>
        <p className="mt-1 text-muted">
          {quizProfile ? 'Nice swiping! Add anything the quiz missed, or go straight to your routine.'
            : 'Describe your skin in your own words. No quiz needed.'}
        </p>
      </div>

      <div data-tour="chat" className="rounded-2xl bg-white p-4 shadow-soft">
        <label htmlFor="skin-text" className="mb-2 block font-bold">Tell me how your skin feels lately…</label>
        <textarea id="skin-text" value={text} maxLength={MAX} rows={5}
          onChange={(e) => onText(e.target.value)}
          placeholder="e.g. my skin looks dull after exams and my T-zone gets oily by lunch. Hinglish bhi chalega! 😊"
          className="w-full resize-none rounded-xl border border-ink/15 bg-cream p-3 text-base placeholder:text-muted
            focus:border-blush-deep focus:outline-none" />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className={`text-sm ${text.length > MAX - 50 ? 'text-blush-deep font-bold' : 'text-muted'}`}>
            {text.length}/{MAX}
          </span>
          <Button variant="sage" onClick={read} disabled={!dirty || busy}>
            {busy ? 'Reading…' : '✨ Read my skin'}
          </Button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-blush-light px-4 py-3 font-semibold">{error}</p>}
      {note && <p className="text-sm text-muted">{note}</p>}
      {profile.needs_dermatologist && <DermNotice />}

      <div data-tour="chips">
        <h2 className="mb-2 font-bold">What Compass picked up</h2>
        <ConcernChips profile={profile} onChange={onProfile} />
        {hasProfile && <p className="mt-2 text-sm text-muted">Tap × to remove anything that isn't you.</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Button onClick={build} disabled={busy || (!hasProfile && !dirty)} className="w-full text-lg">
          Build my routine →
        </Button>
        <Button variant="ghost" onClick={onBack}>← Back</Button>
      </div>
    </section>
  )
}
