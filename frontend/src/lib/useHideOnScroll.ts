import { useEffect, useRef, useState } from 'react'

/**
 * For floating corner buttons: true while the visitor scrolls down (so the button never sits on what
 * they're reading); false again when they scroll up, are near the top, or reach the bottom.
 */
export function useHideOnScroll(): boolean {
  const [hidden, setHidden] = useState(false)
  const lastY = useRef(0)
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 140
      if (y < 80 || nearBottom) setHidden(false)
      else if (y > lastY.current + 6) setHidden(true)
      else if (y < lastY.current - 6) setHidden(false)
      lastY.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return hidden
}
