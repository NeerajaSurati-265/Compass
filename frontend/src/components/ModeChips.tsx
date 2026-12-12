import { motion } from 'motion/react'
import { useState } from 'react'
import { modeFromWeather } from '../lib/weather'
import { SleepyMascot } from './MoodEffects'
import type { Mode } from '../types'

const CHIPS: { mode: Exclude<Mode, 'default'>; label: string; icon: string }[] = [
  { mode: 'humid', label: 'Humid day', icon: '☁️' },
  { mode: 'dry_cold', label: 'Dry/cold day', icon: '🧣' },
  { mode: 'travel', label: 'Travel day', icon: '🧳' },
  { mode: 'lazy', label: 'Lazy day (3 steps max)', icon: '🛋️' },
]

/** Pick today's mood/weather. Tapping the active chip goes back to the default routine. */
export function ModeChips({ mode, busy, onChange }: { mode: Mode; busy: boolean; onChange: (m: Mode) => void }) {
  const [weatherMsg, setWeatherMsg] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)

  async function useWeather() {
    setLocating(true); setWeatherMsg(null)
    try {
      const result = await modeFromWeather()
      setWeatherMsg(result.message)
      if (result.mode && result.mode !== mode) onChange(result.mode)
    } catch (e) {
      setWeatherMsg(e instanceof Error ? e.message : "Couldn't check the weather. Pick a chip instead.")
    } finally {
      setLocating(false)
    }
  }

  return (
    <section data-tour="modes" id="modes" className="rounded-3xl border border-line bg-surface p-5">
      <p className="label-num">Mood / weather mode</p>
      <h2 className="display mt-2 text-3xl">What kind of <em>day</em> is it?</h2>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Routine mode">
        {CHIPS.map((c) => {
          const active = mode === c.mode
          return (
            <motion.button key={c.mode} whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} disabled={busy}
              aria-pressed={active} onClick={() => onChange(active ? 'default' : c.mode)}
              className={`min-h-11 rounded-full border px-4 py-2 font-medium transition-colors disabled:opacity-50 ${
                active ? 'border-accent bg-accent text-on-accent' : 'border-line bg-raised text-paper hover:border-accent/60'}`}>
              <span aria-hidden="true">{c.icon}</span> {c.label}
            </motion.button>
          )
        })}
        <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={useWeather} disabled={busy || locating}
          className="min-h-11 rounded-full border border-dashed border-sage/60 px-4 py-2 font-medium text-sage-ink disabled:opacity-50">
          📍 {locating ? 'Checking the sky…' : 'Use my weather'}
        </motion.button>
      </div>
      {mode === 'lazy' && !busy && <div className="mt-4"><SleepyMascot /></div>}
      {weatherMsg && <p className="mt-3 text-muted" role="status">{weatherMsg}</p>}
      {mode !== 'default' && !busy && (
        <p className="mt-3 text-sm text-muted">Tap the highlighted chip again to go back to your everyday routine.</p>
      )}
    </section>
  )
}
