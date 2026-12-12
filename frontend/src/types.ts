// Mirrors backend/app/models.py. Keep the two in sync.

export type Concern =
  | 'acne' | 'oiliness' | 'dryness' | 'dullness' | 'pigmentation'
  | 'sensitivity' | 'fine_lines' | 'dark_circles' | 'large_pores' | 'uneven_texture'
export type SkinType = 'oily' | 'dry' | 'combination' | 'normal' | 'sensitive'
export type Mode = 'default' | 'humid' | 'dry_cold' | 'travel' | 'lazy'
export type Category = 'cleanser' | 'toner' | 'serum' | 'moisturiser' | 'sunscreen' | 'eye' | 'mask'
export type Sensitivity = 'low' | 'medium' | 'high'
/** "ai" = picked by the model and validated; "fallback" = rule-based backup routine. */
export type Source = 'ai' | 'fallback'

export interface Product {
  id: string
  name: string
  category: Category
  price_inr: number
  key_ingredients: string[]
  concerns: Concern[]
  skin_types: SkinType[]
  time_of_day: ('am' | 'pm')[]
  usage: string
  url: string
  image: string
  /** A new launch, from the catalog snapshot's tags. Optional: older backends don't send it. */
  is_new?: boolean
}

export interface SkinProfile {
  skin_type: SkinType | null
  concerns: Concern[]
  sensitivity: Sensitivity
  notes: string | null
  needs_dermatologist: boolean
  /** How much to spend on the routine (one-time cost of the products), in ₹. null = no limit. */
  budget_inr: number | null
}

export interface RoutineStep {
  step: number
  product_id: string
  reason: string
  how_to_use: string
}

export interface TimelineStop {
  week: 1 | 2 | 4 | 8
  expectation: string
  tip: string
}

/** A routine step with product details joined in by the backend. */
export interface StepOut extends RoutineStep {
  name: string
  price_inr: number
  url: string
  image: string
  category: Category
  /** A weekly extra (the mask): nice to have, not a daily step. */
  optional?: boolean
}

/** How full the routine is, from the budget. gentle = the severe-symptom routine. */
export type Tier = 'essentials' | 'standard' | 'complete' | 'gentle'

/** 'Try something new': one new launch picked in code. NOT part of the routine or its total. */
export interface NewLaunch {
  id: string
  name: string
  category: Category
  price_inr: number
  url: string
  image: string
  key_ingredients: string[]
  reason: string
}

export interface RoutineOut {
  am: StepOut[]
  pm: StepOut[]
  timeline: TimelineStop[]
  summary: string
  total_price_inr: number
  budget_inr?: number | null       // optional: older backends don't send it
  within_budget?: boolean | null   // null when there is no budget
  needs_dermatologist: boolean
  source: Source
  tier?: Tier | null               // optional: older backends don't send these three
  tier_note?: string | null
  new_launch?: NewLaunch | null
}

export interface ExtractResponse {
  profile: SkinProfile
  source: Source
}

export const EMPTY_PROFILE: SkinProfile = {
  skin_type: null, concerns: [], sensitivity: 'low', notes: null, needs_dermatologist: false, budget_inr: null,
}

export const CONCERN_LABELS: Record<Concern, string> = {
  acne: 'breakouts', oiliness: 'oiliness', dryness: 'dryness', dullness: 'dullness',
  pigmentation: 'dark spots', sensitivity: 'sensitivity', fine_lines: 'fine lines',
  dark_circles: 'dark circles', large_pores: 'large pores', uneven_texture: 'uneven texture',
}

export const SKIN_TYPE_LABELS: Record<SkinType, string> = {
  oily: 'oily skin', dry: 'dry skin', combination: 'combination skin', normal: 'normal skin',
  sensitive: 'sensitive skin',
}
