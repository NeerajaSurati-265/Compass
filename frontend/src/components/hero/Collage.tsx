import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useState, type CSSProperties, type RefObject } from 'react'
import { thumb } from '../../lib/steps'

export interface CollageItem { name: string; image: string }

// Where each photo sits (percent of the hero), its size in px, tilt and parallax depth.
// Phones: 12 photos hugging the edges. Desktop: 16 photos in the side columns (the centre stays clear
// for the headline, so text never sits on a bright photo).
type Slot = { left: number; top: number; size: number; tilt: number; depth: number }
const PHONE_SLOTS: Slot[] = [
  { left: 2, top: 2, size: 74, tilt: -8, depth: 0.6 },
  { left: 76, top: 2, size: 84, tilt: 7, depth: 1 },
  { left: 40, top: -2, size: 52, tilt: 4, depth: 0.4 },
  { left: 93, top: 30, size: 58, tilt: -6, depth: 0.8 },
  { left: -12, top: 36, size: 58, tilt: 9, depth: 0.9 },
  { left: 3, top: 86, size: 74, tilt: 6, depth: 1.1 },
  { left: 74, top: 88, size: 80, tilt: -9, depth: 0.7 },
  { left: 42, top: 95, size: 52, tilt: 10, depth: 0.5 },
  { left: 94, top: 58, size: 52, tilt: 5, depth: 1.2 },
  { left: -12, top: 62, size: 52, tilt: -5, depth: 0.5 },
  { left: 22, top: 10, size: 44, tilt: -12, depth: 1.3 },
  { left: 62, top: 11, size: 46, tilt: 12, depth: 1 },
]
const DESKTOP_SLOTS: Slot[] = [
  { left: 2, top: 4, size: 110, tilt: -8, depth: 0.6 },
  { left: 15, top: 22, size: 84, tilt: 6, depth: 1 },
  { left: 3, top: 40, size: 130, tilt: -5, depth: 0.8 },
  { left: 18, top: 57, size: 100, tilt: 8, depth: 1.1 },
  { left: 4, top: 73, size: 112, tilt: 5, depth: 0.7 },
  { left: 19, top: 86, size: 84, tilt: -9, depth: 1.2 },
  { left: 24, top: 3, size: 70, tilt: -12, depth: 1.3 },
  { left: 11, top: 95, size: 70, tilt: 7, depth: 0.5 },
  { left: 79, top: 3, size: 112, tilt: 7, depth: 1 },
  { left: 90, top: 21, size: 80, tilt: -6, depth: 0.8 },
  { left: 75, top: 36, size: 136, tilt: 8, depth: 1 },
  { left: 90, top: 52, size: 84, tilt: 5, depth: 1.2 },
  { left: 77, top: 66, size: 104, tilt: -7, depth: 0.6 },
  { left: 89, top: 80, size: 96, tilt: 9, depth: 0.9 },
  { left: 72, top: 92, size: 70, tilt: -4, depth: 0.5 },
  { left: 70, top: 4, size: 62, tilt: 10, depth: 1.1 },
]

function useIsWide() {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

/** Real product photos floating around the headline. Parallax on mouse (and tilt on phones where allowed). */
export function Collage({ items, boundsRef }: { items: CollageItem[]; boundsRef: RefObject<HTMLElement | null> }) {
  const wide = useIsWide()
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const sx = useSpring(px, { stiffness: 60, damping: 20 })
  const sy = useSpring(py, { stiffness: 60, damping: 20 })

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      px.set(e.clientX / window.innerWidth - 0.5)
      py.set(e.clientY / window.innerHeight - 0.5)
    }
    // Device tilt only where no permission prompt is needed (not iOS Safari).
    const needsPermission = typeof (DeviceOrientationEvent as unknown as { requestPermission?: unknown })?.requestPermission === 'function'
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      px.set(Math.max(-0.5, Math.min(0.5, e.gamma / 60)))
      py.set(Math.max(-0.5, Math.min(0.5, (e.beta - 45) / 60)))
    }
    window.addEventListener('pointermove', onMove)
    if (!needsPermission) window.addEventListener('deviceorientation', onTilt)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('deviceorientation', onTilt)
    }
  }, [px, py])

  const slots = wide ? DESKTOP_SLOTS : PHONE_SLOTS
  const shown = items.slice(0, slots.length)
  return (
    <div className="absolute inset-0" aria-label="Pilgrim products">
      {shown.map((item, i) => (
        <Photo key={item.image + i} item={item} slot={slots[i]} index={i} sx={sx} sy={sy} boundsRef={boundsRef} />
      ))}
    </div>
  )
}

function Photo({ item, slot, index, sx, sy, boundsRef }: {
  item: CollageItem
  slot: Slot
  index: number
  sx: MotionValue<number>
  sy: MotionValue<number>
  boundsRef: RefObject<HTMLElement | null>
}) {
  const [label, setLabel] = useState(false)
  const x = useTransform(sx, (v) => v * slot.depth * -40)
  const y = useTransform(sy, (v) => v * slot.depth * -40)
  const size = slot.size
  const drift = { '--fx': `${(index % 3) * 4 - 4}px`, '--fy': `${-6 - (index % 4) * 3}px`, '--fd': `${7 + (index % 5)}s`,
    animationDelay: `${-index * 0.7}s` } as CSSProperties

  return (
    <motion.div className="absolute" style={{ left: `${slot.left}%`, top: `${slot.top}%`, x, y }}
      initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.2 + index * 0.05, type: 'spring', stiffness: 200, damping: 18 }}>
      <motion.button type="button" drag dragConstraints={boundsRef} dragElastic={0.2} dragMomentum={false}
        whileDrag={{ scale: 1.1, zIndex: 30 }} whileHover={{ scale: 1.06 }}
        onTap={() => { setLabel(true); setTimeout(() => setLabel(false), 2200) }}
        className="relative block cursor-grab touch-none active:cursor-grabbing"
        aria-label={item.name} style={{ rotate: slot.tilt }}>
        <span className="float block" style={drift}>
          <img src={thumb(item.image, 240)} alt="" width={size} height={size} loading="lazy" decoding="async" draggable={false}
            className="rounded-2xl bg-paper object-cover shadow-[0_18px_40px_-14px_rgb(0_0_0/0.9)] ring-1 ring-white/10"
            style={{ width: size, height: size }} />
        </span>
        <AnimatePresence>
          {label && (
            <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="absolute left-1/2 top-full z-40 mt-2 w-40 -translate-x-1/2 rounded-xl bg-paper px-3 py-2 text-center text-xs font-semibold text-ink shadow-soft"
              style={{ rotate: -slot.tilt }}>
              {item.name}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </motion.div>
  )
}
