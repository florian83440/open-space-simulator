// Aléatoire du jeu. Logique pure (ni Vue ni Babylon) : portable telle quelle côté serveur (V4+),
// où l'on passera un générateur à graine pour des parties reproductibles.

/** Générateur de nombres dans [0, 1[, même contrat que Math.random. */
export type Rng = () => number

/** Générateur à graine (mulberry32) : même graine → même suite. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function randomIndex(n: number, rng: Rng = Math.random): number {
  return Math.floor(rng() * n)
}

/** Mélange de Fisher-Yates ; renvoie une copie. */
export function shuffle<T>(list: readonly T[], rng: Rng = Math.random): T[] {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

/**
 * Tirage sans remise d'indices dans [0, size[ : on ne revoit pas un scénario tant que tous les
 * autres ne sont pas passés. Au réassort, le scénario courant est exclu pour éviter un doublon
 * immédiat.
 */
export class NoRepeatDeck {
  private queue: number[]
  current: number

  constructor(
    private readonly size: number,
    private readonly rng: Rng = Math.random,
  ) {
    this.current = randomIndex(size, rng)
    this.queue = this.refill()
  }

  next(): number {
    if (!this.queue.length) this.queue = this.refill()
    const n = this.queue.pop()
    if (n !== undefined) this.current = n
    return this.current
  }

  private refill(): number[] {
    const others = [...Array(this.size).keys()].filter((i) => i !== this.current)
    return shuffle(others, this.rng)
  }
}

/** Hachage d'une chaîne en entier 32 bits (FNV-1a) : graine stable dérivée d'un identifiant. */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Mélange stable : même clé → même ordre (affichage d'une tâche identique à chaque ouverture). */
export function stableShuffle<T>(list: readonly T[], key: string): T[] {
  return shuffle(list, seededRng(hashString(key)))
}
