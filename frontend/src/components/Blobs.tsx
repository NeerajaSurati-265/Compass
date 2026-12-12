/** Soft colour blobs drifting behind a section. Decorative only. */
const TONES = {
  peach: 'radial-gradient(circle, rgb(255 159 110 / 0.16), transparent 68%)',
  sage: 'radial-gradient(circle, rgb(156 196 164 / 0.12), transparent 68%)',
  plum: 'radial-gradient(circle, rgb(140 82 160 / 0.14), transparent 68%)',
}

export function Blobs({ variant = 0 }: { variant?: number }) {
  const spots = [
    { tone: TONES.peach, cls: '-left-24 top-0 size-[28rem]', delay: '0s' },
    { tone: TONES.plum, cls: '-right-28 top-1/3 size-[32rem]', delay: '-6s' },
    { tone: TONES.sage, cls: 'left-1/4 -bottom-24 size-[24rem]', delay: '-11s' },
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
