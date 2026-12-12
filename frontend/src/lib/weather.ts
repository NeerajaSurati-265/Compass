import type { Mode } from '../types'

export interface WeatherResult {
  mode: Mode | null        // null = mild day, keep the usual routine
  message: string
}

function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error("Your browser can't share location. Pick a chip instead."))
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, (err) => {
      reject(new Error(err.code === err.PERMISSION_DENIED
        ? 'No worries! Location is off, so just pick the chip that matches your day.'
        : "Couldn't find your location just now. Pick a chip instead."))
    }, { timeout: 10_000, maximumAge: 600_000 })
  })
}

/** Map today's temperature and humidity to a routine mode. */
export function weatherToMode(tempC: number, humidity: number): Mode | null {
  if (humidity >= 70 && tempC >= 24) return 'humid'
  if (tempC <= 15 || humidity <= 35) return 'dry_cold'
  return null
}

/** Browser location → Open-Meteo (free, no key) → mode. Coordinates are rounded and never stored. */
export async function modeFromWeather(): Promise<WeatherResult> {
  const pos = await position()
  const lat = pos.coords.latitude.toFixed(2)
  const lon = pos.coords.longitude.toFixed(2)
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m`
  let data: { current?: { temperature_2m?: number; relative_humidity_2m?: number } }
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    if (!res.ok) throw new Error()
    data = await res.json()
  } catch {
    throw new Error("Couldn't check the weather right now. Pick a chip instead.")
  }
  const t = data.current?.temperature_2m
  const h = data.current?.relative_humidity_2m
  if (typeof t !== 'number' || typeof h !== 'number') throw new Error("Couldn't read the weather. Pick a chip instead.")
  const mode = weatherToMode(t, h)
  const now = `${Math.round(t)}°C, ${Math.round(h)}% humidity`
  if (mode === 'humid') return { mode, message: `${now}: a humid day. Going lighter ☁️` }
  if (mode === 'dry_cold') return { mode, message: `${now}: dry or cold. Adding comfort 🧣` }
  return { mode: null, message: `${now}: a mild day, so your usual routine is perfect 🌤️` }
}
