import type { CSSProperties } from 'react'
import { useMemo } from 'react'
import { CONCERN_LABELS, type Product } from '../types'

const EXTRA = ['exam-week dullness', 'oily T-zone', 'Jeju', 'SPF 50', 'humid Mumbai', 'night-owl skin', 'glass-skin goals']

/** Two tilted ribbons of ingredients and concerns, scrolling in opposite directions. Decorative. */
export function Marquee({ products }: { products: Product[] }) {
  const [rowA, rowB] = useMemo(() => {
    const ingredients = [...new Set(products.flatMap((p) => p.key_ingredients))].slice(0, 18)
    const concerns = Object.values(CONCERN_LABELS)
    const a = ingredients.length ? ingredients : ['niacinamide', 'vitamin C', 'hyaluronic acid', 'retinol', 'ceramides']
    return [[...a, ...EXTRA.slice(0, 3)], [...concerns, ...EXTRA.slice(3)]]
  }, [products])

  return (
    <div className="relative overflow-hidden py-8" aria-hidden="true">
      <Ribbon words={rowA} className="-rotate-3 bg-peach text-on-accent" speed="55s" />
      <Ribbon words={rowB} className="marquee-reverse -mt-3 rotate-2 border-y border-line bg-surface text-paper" speed="48s" />
    </div>
  )
}

function Ribbon({ words, className, speed }: { words: string[]; className: string; speed: string }) {
  const line = words.join('  ✦  ') + '  ✦  '
  return (
    <div className={`marquee -mx-[5%] w-[110%] overflow-hidden py-3 ${className}`}>
      <div className="marquee-track flex w-max whitespace-nowrap font-serif text-2xl italic"
        style={{ '--marquee-speed': speed } as CSSProperties}>
        <span className="pr-0">{line}</span>
        <span>{line}</span>
      </div>
    </div>
  )
}
