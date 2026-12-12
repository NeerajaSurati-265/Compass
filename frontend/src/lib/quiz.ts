import type { Concern, SkinProfile } from '../types'

export interface QuizCard {
  id: string
  emoji: string
  title: string
  hint: string
  concerns: Concern[]
  skin?: 'oily' | 'dry'
  sensitive?: boolean
}

export const QUIZ_CARDS: QuizCard[] = [
  { id: 'oily', emoji: '💧', title: 'Oily by noon', hint: 'That midday shine, especially on the T-zone.', concerns: ['oiliness'], skin: 'oily' },
  { id: 'tight', emoji: '🏜️', title: 'Feels tight after washing', hint: 'Like your skin is a size too small.', concerns: ['dryness'], skin: 'dry' },
  { id: 'red', emoji: '🌶️', title: 'Gets red or stings easily', hint: 'New products sometimes sting or flush.', concerns: ['sensitivity'], sensitive: true },
  { id: 'spots', emoji: '🎯', title: 'Dark spots or uneven tone', hint: 'Marks that hang around after a pimple or sun.', concerns: ['pigmentation'] },
  { id: 'breakouts', emoji: '🌋', title: 'Breakouts often', hint: 'Pimples that pop up more than you’d like.', concerns: ['acne'] },
  { id: 'lines', emoji: '〰️', title: 'Fine lines bother me', hint: 'Little lines around eyes or forehead.', concerns: ['fine_lines'] },
  { id: 'dull', emoji: '🌫️', title: 'Dull, tired-looking skin', hint: 'Missing that fresh glow lately.', concerns: ['dullness'] },
  { id: 'puffy', emoji: '👀', title: 'Under-eye puffiness', hint: 'Puffy or dark under-eyes in the morning.', concerns: ['dark_circles'] },
]

/** Turn "that's me" answers into a SkinProfile. Oily + tight together means combination skin. */
export function quizToProfile(yes: Set<string>): SkinProfile {
  const picked = QUIZ_CARDS.filter((c) => yes.has(c.id))
  const concerns = [...new Set(picked.flatMap((c) => c.concerns))]
  const oily = picked.some((c) => c.skin === 'oily')
  const dry = picked.some((c) => c.skin === 'dry')
  const sensitive = picked.some((c) => c.sensitive)
  return {
    skin_type: oily && dry ? 'combination' : oily ? 'oily' : dry ? 'dry' : sensitive ? 'sensitive' : null,
    concerns,
    sensitivity: sensitive ? 'high' : 'low',
    notes: null,
    needs_dermatologist: false,
    budget_inr: null,
  }
}
