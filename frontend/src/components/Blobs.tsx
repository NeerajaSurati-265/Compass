/** Soft colour blobs drifting behind a section. Decorative only. */
// Colours come from index.css (--blob-a/b/c), so they suit both the day and the night theme.
const TONES = {
  a: 'radial-gradient(circle, var(--blob-a), transparent 68%)',
  b: 'radial-gradient(circle, var(--blob-b), transparent 68%)',
  c: 'radial-gradient(circle, var(--blob-c), transparent 68%)',
}

export function Blobs({ variant = 0 }: { variant?: number }) {
  const spots = [
    { tone: TONES.a, cls: '-left-24 top-0 size-[28rem]', delay: '0s' },
    { tone: TONES.b, cls: '-right-28 top-1/3 size-[32rem]', delay: '-6s' },
    { tone: TONES.c, cls: 'left-1/4 -bottom-24 size-[24rem]', delay: '-11s' },
  ]
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {spots.map((s, i) => (
        <span key={i} className={`blob ${s.cls}`}
          style={{ background: s.tone, animationDelay: s.delay, animationDuration: `${16 + ((i + variant) % 3) * 4}s` }} />
      ))}
    </div>
  )
}
