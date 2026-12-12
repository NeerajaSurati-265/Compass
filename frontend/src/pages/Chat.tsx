import { useState } from 'react'
import { BudgetPicker } from '../components/BudgetPicker'
import { Blobs } from '../components/Blobs'
import { Button } from '../components/Button'
import { ConcernChips } from '../components/ConcernChips'
import { DermNotice } from '../components/DermNotice'
import { ApiError, extractProfile } from '../lib/api'
import type { SkinProfile } from '../types'

const MAX = 500

export function Chat({ quizProfile, profile, text, onProfile, onText, onBuild, onBack, onRead }: {
  quizProfile: SkinProfile | null
  profile: SkinProfile
  text: string
  onProfile: (p: SkinProfile) => void
  onText: (t: string) => void
  onBuild: (p: SkinProfile) => void
  onBack: () => void
  onRead?: () => void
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
      // The budget picker on this screen counts as the quiz answer; a budget written in the chat wins.
      const quiz = quizProfile ? { ...quizProfile, budget_inr: profile.budget_inr } : null
      const res = await extractProfile(trimmed, quiz)
      const merged = { ...res.profile, budget_inr: res.profile.budget_inr ?? profile.budget_inr }
      onProfile(merged)
      setReadText(trimmed)
      onRead?.()
      if (res.source === 'fallback') setNote("The AI couldn't read that just now, so Compass kept your quiz answers.")
      return merged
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
    <section className="relative isolate mx-auto grid max-w-md gap-5 px-5 pt-4 lg:max-w-6xl lg:grid-cols-2 lg:gap-10">
      <Blobs />
      <div className="flex flex-col gap-5">
      <div>
        <p className="label-num">Ask your skin</p>
        <h1 className="display mt-2 text-[clamp(2.4rem,6vw,4.5rem)]">How does your skin <em>feel</em> lately?</h1>
        <p className="mt-3 text-muted">
          {quizProfile ? 'Nice swiping! Add anything the quiz missed, or go straight to your routine.'
            : 'Describe your skin in your own words. No quiz needed.'}
        </p>
      </div>

      <div data-tour="chat" className="rounded-3xl border border-line bg-surface p-4">
        <label htmlFor="skin-text" className="mb-2 block font-semibold">Tell me how your skin feels lately…</label>
        <textarea id="skin-text" value={text} maxLength={MAX} rows={5}
          onChange={(e) => onText(e.target.value)}
          placeholder="e.g. my skin looks dull after exams and my T-zone gets oily by lunch, budget 1000. Hinglish bhi chalega! 😊"
          className="w-full resize-none rounded-2xl border border-line bg-raised p-3 text-base text-paper placeholder:text-muted
            focus:border-accent focus:outline-none" />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className={`text-sm ${text.length > MAX - 50 ? 'text-accent-ink font-bold' : 'text-muted'}`}>
            {text.length}/{MAX}
          </span>
          <Button variant="secondary" onClick={read} disabled={!dirty || busy}>
            {busy ? 'Reading…' : '✨ Read my skin'}
          </Button>
        </div>
      </div>

      <div className="rounded-3xl border border-line bg-surface p-4">
        <BudgetPicker id="chat-budget" value={profile.budget_inr ?? null}
          onChange={(v) => onProfile({ ...profile, budget_inr: v })} />
      </div>
      </div>

      <div className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start lg:pt-20">

      {error && <p role="alert" className="rounded-2xl border border-accent bg-accent-soft px-4 py-3 font-semibold">{error}</p>}
      {note && <p className="text-sm text-muted">{note}</p>}
      {profile.needs_dermatologist && <DermNotice />}

      <div data-tour="chips">
        <h2 className="label-num mb-3">What Compass picked up</h2>
        <ConcernChips profile={profile} onChange={onProfile} />
        {hasProfile && <p className="mt-3 text-sm text-muted">Tap × to remove anything that isn't you. (The stickers wiggle if you drag them.)</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Button onClick={build} disabled={busy || (!hasProfile && !dirty)} className="w-full text-lg">
          Build my routine →
        </Button>
        <Button variant="ghost" onClick={onBack}>← Back</Button>
      </div>
      </div>
    </section>
  )
}
