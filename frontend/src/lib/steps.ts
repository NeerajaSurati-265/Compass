import type { Category } from '../types'

export const STEP_LABEL: Record<Category, string> = {
  cleanser: 'Cleanse', toner: 'Tone', serum: 'Treat', moisturiser: 'Moisturise',
  sunscreen: 'Protect', eye: 'Eye care', mask: 'Mask',
}

export const STEP_EMOJI: Record<Category, string> = {
  cleanser: '🫧', toner: '💦', serum: '💧', moisturiser: '🧴', sunscreen: '☀️', eye: '👁️', mask: '🎭',
}

/** Shopify CDN images take a width parameter, so we can fetch a small thumbnail. */
export function thumb(url: string, width = 240): string {
  if (!url.includes('cdn.shopify.com')) return url
  return url + (url.includes('?') ? '&' : '?') + `width=${width}`
}

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`
