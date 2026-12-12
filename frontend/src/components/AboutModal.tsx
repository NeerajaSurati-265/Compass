import { Modal } from './Modal'

export type TryTarget = 'quiz' | 'chat' | 'shelf' | 'new' | 'timeline' | 'modes' | 'share' | 'tour'

const FEATURES: { id: TryTarget; icon: string; name: string; line: string }[] = [
  { id: 'quiz', icon: '👆', name: 'Swipe quiz', line: 'Eight cards, swipe right if it’s you.' },
  { id: 'chat', icon: '💬', name: 'Ask your skin', line: 'Describe your skin in your own words (Hinglish too).' },
  { id: 'shelf', icon: '🧴', name: 'Routine shelf', line: 'AM/PM products drop in; tap one to see why it was picked.' },
  { id: 'new', icon: '🆕', name: 'Try something new', line: 'One real new launch that suits your skin, as an optional extra.' },
  { id: 'timeline', icon: '📈', name: 'Glow-up timeline', line: 'Realistic expectations for weeks 1, 2, 4 and 8.' },
  { id: 'modes', icon: '☁️', name: 'Mood & weather', line: 'Humid, cold, travel or lazy day, or use your local weather.' },
  { id: 'share', icon: '✨', name: 'Share card', line: 'Download or share a card. No personal data.' },
  { id: 'tour', icon: '🧭', name: 'Guided tour', line: 'A quick spotlight walk-through of everything.' },
]

const AI_STEPS = ['Your words', 'Skin profile', "Picks from Pilgrim's catalog only", 'Explained routine']

export function AboutModal({ open, onClose, onTry }: { open: boolean; onClose: () => void; onTry: (t: TryTarget) => void }) {
  return (
    <Modal open={open} onClose={onClose} label="About Compass">
      <div className="flex flex-col gap-7 pr-1">
        <div className="pr-10">
          <p className="label-num">About</p>
          <h2 className="display mt-1 text-3xl">What is <em>Compass</em>?</h2>
          <p className="mt-2 text-muted">
            A playful AI routine finder, imagined as an addition to Pilgrim's site. Tell it about your skin and it
            builds an AM/PM routine from Pilgrim's real catalog, explaining every pick.
          </p>
        </div>

        <section>
          <h3 className="label-num mb-3">How to explore</h3>
          <ul className="flex flex-col gap-2">
            {FEATURES.map((f) => (
              <li key={f.id} className="flex items-center gap-3 rounded-2xl border border-line bg-raised px-4 py-3">
                <span className="text-2xl" aria-hidden="true">{f.icon}</span>
                <span className="flex-1">
                  <span className="block font-semibold">{f.name}</span>
                  <span className="block text-sm text-muted">{f.line}</span>
                </span>
                <button onClick={() => onTry(f.id)} className="min-h-11 shrink-0 rounded-full border border-accent/60 px-3 text-sm font-semibold text-accent-ink hover:bg-accent hover:text-on-accent">
                  Try it
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="label-num mb-3">How the AI works</h3>
          <ol className="flex flex-col gap-1">
            {AI_STEPS.map((s, i) => (
              <li key={s} className="flex flex-col">
                <span className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3">
                  <span className="display text-xl text-accent-ink">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-medium">{s}</span>
                </span>
                {i < AI_STEPS.length - 1 && <span className="ml-8 text-muted" aria-hidden="true">↓</span>}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted">
            Designed for Claude (Haiku extracts your profile, Sonnet builds the routine); the live demo runs on Gemini's
            free tier through the same prompts. Every product id is checked against the catalog in code, with a
            rule-based backup routine if anything fails.
          </p>
        </section>

        <section>
          <h3 className="label-num mb-2">Built by</h3>
          <p className="display text-2xl">Neeraja Surati</p>
          <p className="mt-2 flex gap-4">
            <a href="https://github.com/NeerajaSurati-265" target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-accent-ink underline-offset-4 hover:underline">GitHub ↗</a>
            {/* TODO: add LinkedIn URL, then make this a link like GitHub above. */}
            <span className="inline-flex min-h-11 items-center text-muted">LinkedIn (coming soon)</span>
          </p>
        </section>

        <section className="border-t border-line pt-4 text-sm text-muted">
          <p className="text-paper">🩺 Not medical advice. Patch-test new products. See a dermatologist for persistent or severe skin issues.</p>
          <p className="mt-2">Compass is an independent concept prototype, not an official Pilgrim product.</p>
        </section>
      </div>
    </Modal>
  )
}
