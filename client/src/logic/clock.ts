// Temps de jeu (pur, portable serveur) : une journée de travail (9 h → 18 h) dure DAY_REAL_SECONDS
// réelles. Certains créneaux (le daily) ont une durée réelle imposée : le temps y ralentit, et le
// reste de la journée accélère d'autant pour que la journée garde la même durée réelle.

export const DAY_START = 9 * 60
export const DAY_END = 18 * 60
/** Durée réelle d'une journée de jeu (s). */
export const DAY_REAL_SECONDS = 600
/** Durée réelle du daily (s), quelle que soit sa durée dans le calendrier. */
export const DAILY_REAL_SECONDS = 90
export const LAST_DAY = 4

/** Créneau à durée réelle imposée : [start, start + duration[ (minutes de jeu) en `real` secondes. */
export interface TimeWindow {
  start: number
  duration: number
  real: number
}

/** Fenêtres valides, triées, sans chevauchement, dans la journée. */
function clean(windows: readonly TimeWindow[]): TimeWindow[] {
  const out: TimeWindow[] = []
  for (const w of [...windows].sort((a, b) => a.start - b.start)) {
    const start = Math.max(DAY_START, w.start)
    const end = Math.min(DAY_END, w.start + w.duration)
    const prevEnd = out.length ? out[out.length - 1]!.start + out[out.length - 1]!.duration : DAY_START
    if (end > start && start >= prevEnd) out.push({ start, duration: end - start, real: w.real })
  }
  return out
}

/** Vitesse hors créneaux (minutes de jeu par seconde réelle). */
export function baseRate(windows: readonly TimeWindow[]): number {
  const w = clean(windows)
  const minutes = DAY_END - DAY_START - w.reduce((s, x) => s + x.duration, 0)
  const real = DAY_REAL_SECONDS - w.reduce((s, x) => s + x.real, 0)
  return minutes / Math.max(1, real)
}

/** Heure de jeu (minutes depuis minuit) après `sec` secondes réelles dans la journée. */
export function minutesAt(sec: number, windows: readonly TimeWindow[]): number {
  const w = clean(windows)
  const rate = baseRate(w)
  let t = Math.max(0, sec)
  let m = DAY_START
  for (const x of w) {
    const before = (x.start - m) / rate
    if (t < before) return m + t * rate
    t -= before
    if (t < x.real) return x.start + (t / x.real) * x.duration
    t -= x.real
    m = x.start + x.duration
  }
  return Math.min(DAY_END, m + t * rate)
}

/** Inverse : secondes réelles dans la journée où l'horloge atteint `minute`. */
export function secondsAt(minute: number, windows: readonly TimeWindow[]): number {
  const w = clean(windows)
  const rate = baseRate(w)
  const target = Math.max(DAY_START, Math.min(DAY_END, minute))
  let s = 0
  let m = DAY_START
  for (const x of w) {
    if (target <= x.start) return s + (target - m) / rate
    s += (x.start - m) / rate
    if (target < x.start + x.duration) return s + ((target - x.start) / x.duration) * x.real
    s += x.real
    m = x.start + x.duration
  }
  return s + (target - m) / rate
}

/** Jour et heure de jeu après `realSeconds` depuis le début de la partie (lundi 9 h). */
export function gameClock(realSeconds: number, windowsFor: (day: number) => readonly TimeWindow[]) {
  const r = Math.max(0, realSeconds)
  const day = Math.min(LAST_DAY, Math.floor(r / DAY_REAL_SECONDS))
  const sec = r - day * DAY_REAL_SECONDS
  const minutes = sec >= DAY_REAL_SECONDS ? DAY_END : minutesAt(sec, windowsFor(day))
  return { day, minutes, secInDay: sec }
}
