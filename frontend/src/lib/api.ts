// Typed wrappers for the Compass backend. The API key lives only on the backend.
import type { ExtractResponse, Mode, Product, RoutineOut, SkinProfile } from '../types'

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '')

const TIMEOUT_MS = 25_000
const WARMUP_TIMEOUT_MS = 60_000   // Render's free tier can take 50s+ to wake up
const SLOW_AFTER_MS = 4_000        // after this, tell the user the server is waking

export class ApiError extends Error {
  status: number | 'timeout' | 'network'
  constructor(message: string, status: ApiError['status']) {
    super(message)
    this.status = status
  }
}

// ---- "Waking up the server…" state, shared with the UI.
let serverAwake = false
let waking = false
const listeners = new Set<(waking: boolean) => void>()

function setWaking(value: boolean) {
  if (waking === value) return
  waking = value
  listeners.forEach((fn) => fn(value))
}

export function onWakingChange(fn: (waking: boolean) => void): () => void {
  listeners.add(fn)
  fn(waking)
  return () => { listeners.delete(fn) }
}

async function friendlyHttpError(res: Response): Promise<ApiError> {
  let detail = ''
  try {
    const body = await res.json()
    if (typeof body?.detail === 'string') detail = body.detail
  } catch { /* not JSON */ }
  if (res.status === 429) {
    return new ApiError(detail || 'Lots of requests right now. Please try again in a few minutes.', 429)
  }
  if (res.status === 422) {
    return new ApiError('Hmm, that input looks off. Try rephrasing in a sentence or two.', 422)
  }
  return new ApiError('Our skin experts are napping. Please try again in a moment.', res.status)
}

async function once<T>(path: string, init: RequestInit, timeoutMs: number): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const slowTimer = setTimeout(() => { if (!serverAwake) setWaking(true) }, SLOW_AFTER_MS)
  try {
    const res = await fetch(BASE + path, { ...init, signal: controller.signal })
    serverAwake = true          // any answer at all means the server is up
    setWaking(false)
    if (!res.ok) throw await friendlyHttpError(res)
    return (await res.json()) as T
  } catch (err) {
    if (err instanceof ApiError) throw err
    if (controller.signal.aborted) {
      throw new ApiError('This is taking longer than usual. Please try again.', 'timeout')
    }
    throw new ApiError("Can't reach Compass right now. Check your connection and try again.", 'network')
  } finally {
    clearTimeout(timer)
    clearTimeout(slowTimer)
  }
}

/** One request; if it times out while the server is still waking, retry once. Never retries 429. */
async function request<T>(path: string, init: RequestInit = {}, timeoutMs = TIMEOUT_MS): Promise<T> {
  try {
    return await once<T>(path, init, timeoutMs)
  } catch (err) {
    if (err instanceof ApiError && err.status === 'timeout' && !serverAwake) {
      setWaking(true)
      try {
        return await once<T>(path, init, timeoutMs)
      } finally {
        if (serverAwake) setWaking(false)
      }
    }
    if (!serverAwake) setWaking(false)
    throw err
  }
}

const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** Called once on page load to wake the Render instance. Long timeout, no retry. */
export const health = () =>
  once<{ status: string }>('/health', {}, WARMUP_TIMEOUT_MS)

export const getProducts = () => request<Product[]>('/products')

export const extractProfile = (text: string, quizProfile: SkinProfile | null) =>
  request<ExtractResponse>('/profile/extract', post({ text, quiz_profile: quizProfile }))

/** `text` is the user's chat text, sent so the backend can run its symptom check. */
export const buildRoutine = (profile: SkinProfile, mode: Mode, text?: string | null) =>
  request<RoutineOut>('/routine', post({ profile, mode, text: text || null }))

export const getDemoRoutine = () => request<RoutineOut>('/routine/demo')
