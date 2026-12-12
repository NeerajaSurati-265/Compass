// localStorage can throw (private mode, blocked storage), so every access is wrapped.
export function getItem(key: string): string | null {
  try { return window.localStorage.getItem(key) } catch { return null }
}

export function setItem(key: string, value: string): void {
  try { window.localStorage.setItem(key, value) } catch { /* ignore: tour will just show again */ }
}

export const TOUR_DONE_KEY = 'compass.tourDone'
