import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { rupees, thumb } from '../lib/steps'
import { useHideOnScroll } from '../lib/useHideOnScroll'
import { CONCERN_LABELS, type NewLaunch, type Product, type SkinProfile } from '../types'

const DISMISS_KEY = 'compass.newWidgetHidden'
// Things the widget must never sit on top of.
const KEEP_CLEAR = 'button, a, input, textarea, select, [role="tab"], footer'

function readDismissed(): boolean {
  try { return sessionStorage.getItem(DISMISS_KEY) === '1' } catch { return false }
}
function saveDismissed() {
  try { sessionStorage.setItem(DISMISS_KEY, '1') } catch { /* private mode: just hide for now */ }
}

/** True while the widget's box overlaps a button, link, price row or the footer (checked on scroll/resize). */
function useCoversSomething(ref: React.RefObject<HTMLElement | null>): boolean {
  const [covers, setCovers] = useState(false)
  useEffect(() => {
    let frame = 0
    const check = () => {
      frame = 0
      const me = ref.current
      if (!me) return
      const r = me.getBoundingClientRect()
      const hit = [...document.querySelectorAll<HTMLElement>(KEEP_CLEAR)].some((el) => {
        // other floating buttons and the decorative hero photos (data-widget-ok) are fine to sit near
        if (me.contains(el) || el.closest('[data-floating], [data-widget-ok]')) return false
        const b = el.getBoundingClientRect()
        return b.width > 0 && !(b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom)
      })
      setCovers(hit)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(check) }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    const timer = setInterval(schedule, 1200)      // screens change without scrolling, too
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      clearInterval(timer)
      cancelAnimationFrame(frame)
    }
  }, [ref])
  return covers
}

type Item = { product: Product; line: string }

/**
 * "NEW ✨" corner widget (bottom-left, opposite the "?"): a little bottle that wiggles now and then.
 * Tap it for a mini card of Pilgrim's real new launches, personalised once we know your concerns.
 * Only shows if the catalog has new launches; hidden during the tour, while scrolling down, whenever it
 * would cover a button, price or the footer, and for the rest of the session after ×.
 */
export function NewLaunchWidget({ products, profile, pick, hidden }: {
  products: Product[]
  profile: SkinProfile | null
  pick?: NewLaunch | null      // the routine's own "Try something new" pick goes first
  hidden?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [dismissed, setDismissed] = useState(readDismissed)
  const scrolledAway = useHideOnScroll()
  const boxRef = useRef<HTMLDivElement>(null)
  const covers = useCoversSomething(boxRef)

  const items: Item[] = useMemo(() => {
    const concerns = profile?.concerns ?? []
    const fresh = products.filter((p) => p.is_new)
    const overlap = (p: Product) => p.concerns.filter((c) => concerns.includes(c)).length
    fresh.sort((a, b) => Number(b.id === pick?.id) - Number(a.id === pick?.id) || overlap(b) - overlap(a) || a.price_inr - b.price_inr)
    return fresh.map((p) => {
      const shared = p.concerns.find((c) => concerns.includes(c))
      const line = shared ? `For your ${CONCERN_LABELS[shared].toLowerCase()}.`
        : p.key_ingredients.length ? `With ${p.key_ingredients.slice(0, 2).join(' & ')}.` : `A new ${p.category}.`
      return { product: p, line }
    })
  }, [products, profile, pick])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const onDown = (e: PointerEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [open])

  if (!items.length || dismissed) return null
  const show = !hidden && (open || (!scrolledAway && !covers))

  function dismiss() {
    saveDismissed()
    setDismissed(true)
  }

  return (
    // The outer box never moves (so the overlap check measures where the widget WOULD be);
    // only the inner one slides away.
    <div ref={boxRef} data-floating className="fixed z-40" aria-hidden={!show}
      style={{ left: 'max(1rem, env(safe-area-inset-left))', bottom: 'max(1rem, env(safe-area-inset-bottom))',
        pointerEvents: show ? 'auto' : 'none' }}>
    <motion.div animate={{ y: show ? 0 : 120, opacity: show ? 1 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
      <AnimatePresence>
        {open && (
          <motion.div role="dialog" aria-label="New launches from Pilgrim"
            initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }}
            className="absolute bottom-[4.25rem] left-0 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-line
              bg-surface shadow-soft">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <p className="font-serif text-lg">New at Pilgrim <span aria-hidden="true">✨</span></p>
              <button onClick={() => setOpen(false)} aria-label="Close new launches"
                className="grid size-11 place-items-center rounded-full text-muted hover:bg-raised">×</button>
            </div>
            <ul className="max-h-[60vh] overflow-y-auto px-3 py-2">
              {items.map(({ product: p, line }, i) => (
                <li key={p.id} className="flex gap-3 border-b border-line py-3 last:border-b-0">
                  {p.image && <img src={thumb(p.image, 120)} alt="" loading="lazy" width={52} height={52}
                    className="size-13 shrink-0 rounded-xl bg-tile object-cover" />}
                  <div className="min-w-0 flex-1">
                    {i === 0 && pick?.id === p.id && <p className="text-xs font-semibold text-warm-ink">Picked for you</p>}
                    <p className="text-sm font-semibold leading-snug">{p.name}</p>
                    <p className="text-sm text-muted">{line} <span className="font-semibold text-paper">{rupees(p.price_inr)}</span></p>
                    <a href={p.url} target="_blank" rel="noopener noreferrer"
                      className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink underline-offset-4 hover:underline">
                      View on Pilgrim ↗<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </div>
                </li>
              ))}
            </ul>
            <button onClick={dismiss} className="min-h-11 w-full border-t border-line text-sm text-muted hover:bg-raised">
              Hide this for now
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} tabIndex={show ? 0 : -1}
          aria-label={`New launches from Pilgrim (${items.length})`}
          className="wiggle grid size-13 place-items-center rounded-full border border-line bg-surface shadow-soft lg:size-15">
          <Bottle />
        </button>
        <button onClick={dismiss} aria-label="Hide new launches" tabIndex={show ? 0 : -1}
          className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full border border-line bg-surface text-xs
            text-muted before:absolute before:-inset-2.5 before:content-['']">
          ×
        </button>
      </div>
    </motion.div>
    </div>
  )
}

/** An original little bottle with a "NEW" sticker. Decorative: the button has the label. */
function Bottle() {
  return (
    <svg viewBox="0 0 48 48" className="size-10 lg:size-11" aria-hidden="true">
      <rect x="19" y="4" width="10" height="7" rx="2" fill="var(--color-on-accent)" />
      <rect x="17" y="10" width="14" height="5" rx="2" fill="var(--color-accent)" />
      <path d="M14 18 Q14 15 17 15 H31 Q34 15 34 18 V40 Q34 44 30 44 H18 Q14 44 14 40 Z" fill="var(--color-accent)" />
      <path d="M17 22 V38" stroke="white" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      <g transform="rotate(-10 24 31)">
        <rect x="8" y="26" width="32" height="11" rx="5.5" fill="var(--color-peach)" stroke="var(--color-surface)" strokeWidth="1.5" />
        <text x="24" y="34.2" textAnchor="middle" fontSize="8" fontWeight="800" fontFamily="system-ui, sans-serif"
          fill="var(--color-on-accent)">NEW</text>
      </g>
    </svg>
  )
}
