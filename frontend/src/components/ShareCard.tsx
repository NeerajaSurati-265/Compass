import { toPng } from 'html-to-image'
import { useRef, useState } from 'react'
import { rupees } from '../lib/steps'
import { CONCERN_LABELS, type Concern, type RoutineOut } from '../types'
import { Button } from './Button'

/** A pretty, shareable summary. Holds no personal data: no notes, no chat text, no location. */
export function ShareCard({ routine, concerns, onShared, onToast }: {
  routine: RoutineOut
  concerns: Concern[]
  onShared?: () => void
  onToast: (msg: string) => void
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [saving, setSaving] = useState(false)
  const site = window.location.origin
  const top = concerns.slice(0, 3).map((c) => CONCERN_LABELS[c])

  async function download() {
    if (!cardRef.current) return
    setSaving(true)
    try {
      const url = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true, backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--color-ink').trim() || '#FBF8F3' })
      const a = document.createElement('a')
      a.href = url
      a.download = 'my-compass-routine.png'
      a.click()
      onShared?.()
      onToast('Saved your routine card ✨')
    } catch {
      onToast("Couldn't make the image. Try a screenshot instead.")
    } finally {
      setSaving(false)
    }
  }

  async function share() {
    const text = 'I found my skincare routine with Compass ✨'
    if (navigator.share) {
      try {
        await navigator.share({ title: 'My Compass routine', text, url: site })
        onShared?.()
      } catch (e) {
        if ((e as Error).name !== 'AbortError') onToast("Couldn't open sharing. Try Download instead.")
      }
      return
    }
    try {
      await navigator.clipboard.writeText(site)
      onShared?.()
      onToast('Link copied ✨')
    } catch {
      onToast(`Copy this link: ${site}`)
    }
  }

  const list = (steps: RoutineOut['am']) => (
    <ol className="mt-2 space-y-1">
      {steps.map((s, n) => (
        <li key={s.product_id + n} className="flex gap-2 text-sm leading-snug">
          <span className="text-accent-ink">{String(n + 1).padStart(2, '0')}</span>
          <span>{s.name}</span>
        </li>
      ))}
    </ol>
  )

  return (
    <section data-tour="share" id="share" className="flex flex-col gap-4">
      <div>
        <p className="label-num">Share card</p>
        <h2 className="display mt-2 text-3xl">Keep it, <em>share</em> it</h2>
      </div>

      <div ref={cardRef} className="rounded-3xl border border-line bg-surface p-6 text-paper">
        <div className="flex items-center justify-between">
          <p className="font-serif text-xl">My Compass routine ✨</p>
          <img src="/favicon.svg" alt="" className="size-9" />
        </div>
        {top.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-2">
            {top.map((c) => (
              <span key={c} className="rounded-full border border-accent/70 px-3 py-0.5 text-sm">{c}</span>
            ))}
          </p>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><p className="text-xs uppercase tracking-[0.14em] text-muted">☀️ Morning</p>{list(routine.am)}</div>
          <div><p className="text-xs uppercase tracking-[0.14em] text-muted">🌙 Night</p>{list(routine.pm)}</div>
        </div>
        {routine.new_launch && (
          <p className="mt-4 text-sm"><span className="text-muted">Trying next:</span> {routine.new_launch.name} ✨</p>
        )}
        <p className="mt-4 font-serif text-lg italic text-accent-ink">{routine.summary}</p>
        <p className="mt-3 text-sm text-muted">
          Total <span className="font-semibold text-paper">{rupees(routine.total_price_inr)}</span>
          {routine.budget_inr ? <> of {rupees(routine.budget_inr)} budget{routine.within_budget ? ' ✓' : ''}</> : ' · each product counted once'}
        </p>
        <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
          {site.replace(/^https?:\/\//, '')} · a routine finder concept for Pilgrim
        </p>
      </div>

      <div className="flex gap-3">
        <Button className="flex-1" onClick={download} disabled={saving}>{saving ? 'Saving…' : '⬇ Download'}</Button>
        <Button variant="secondary" className="flex-1" onClick={share}>↗ Share</Button>
      </div>
    </section>
  )
}
