import { motion, useSpring } from 'motion/react'
import { useEffect, useRef, type RefObject } from 'react'

/**
 * A large compass whose needle follows the cursor (or the scroll position on touch screens),
 * and swings to point at `target` while `pointAtTarget` is true (e.g. the Start button is hovered).
 */
export function BigCompass({ target, pointAtTarget }: { target: RefObject<HTMLElement | null>; pointAtTarget: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const angle = useSpring(0, { stiffness: 70, damping: 12 })
  const last = useRef(0)
  const pointer = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    // Turn by the shortest way round, so the needle never spins a full circle across ±180°.
    const aimAt = (x: number, y: number) => {
      const box = ref.current?.getBoundingClientRect()
      if (!box) return
      const deg = (Math.atan2(y - (box.top + box.height / 2), x - (box.left + box.width / 2)) * 180) / Math.PI + 90
      let delta = deg - (last.current % 360)
      delta = ((delta + 540) % 360) - 180
      last.current += delta
      angle.set(last.current)
    }
    const update = () => {
      if (pointAtTarget && target.current) {
        const t = target.current.getBoundingClientRect()
        aimAt(t.left + t.width / 2, t.top + t.height / 2)
      } else if (pointer.current) {
        aimAt(pointer.current.x, pointer.current.y)
      }
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') { pointer.current = { x: e.clientX, y: e.clientY }; update() }
    }
    const onScroll = () => {
      if (pointer.current || pointAtTarget) return
      last.current = window.scrollY * 0.4
      angle.set(last.current)
    }
    update()
    window.addEventListener('pointermove', onMove)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
    }
  }, [angle, pointAtTarget, target])

  return (
    <div ref={ref} className="relative size-36 sm:size-44 lg:size-52" aria-hidden="true">
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full">
        <defs>
          <radialGradient id="dial" cx="50%" cy="45%" r="60%">
            <stop offset="0" stopColor="#24242A" />
            <stop offset="1" stopColor="#111113" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="96" fill="url(#dial)" stroke="#FF9F6E" strokeWidth="2" />
        <circle cx="100" cy="100" r="82" fill="none" stroke="#2A2A2E" strokeWidth="1" />
        {Array.from({ length: 36 }, (_, i) => (
          <line key={i} x1="100" y1="8" x2="100" y2={i % 9 === 0 ? 22 : 15} stroke={i % 9 === 0 ? '#F4EFE9' : '#A39E98'}
            strokeWidth={i % 9 === 0 ? 2.5 : 1} transform={`rotate(${i * 10} 100 100)`} />
        ))}
        {[['N', 100, 40], ['E', 162, 106], ['S', 100, 170], ['W', 38, 106]].map(([l, x, y]) => (
          <text key={l as string} x={x as number} y={y as number} textAnchor="middle" fill="#A39E98"
            style={{ font: 'italic 18px "Fraunces Variable", serif' }}>{l}</text>
        ))}
      </svg>
      <motion.svg viewBox="0 0 200 200" className="absolute inset-0 size-full" style={{ rotate: angle }}>
        <path d="M100 28 L110 100 L100 108 L90 100 Z" fill="#FF9F6E" />
        <path d="M100 172 L90 100 L100 92 L110 100 Z" fill="#F4EFE9" opacity="0.85" />
        <circle cx="100" cy="100" r="7" fill="#0A0A0B" stroke="#FF9F6E" strokeWidth="2" />
      </motion.svg>
    </div>
  )
}
