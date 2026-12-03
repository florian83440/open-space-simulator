// Fabriques de tâches : une ligne = une tâche, pour étendre les banques facilement (objectif ~100/rôle).
import type { RoleId } from '../roles'
import type { ChoisirTask, ComposerTask, CompleterTask, OrdonnerTask, Task, TrierTask, TrouverTask } from '@/logic/tasks'

export interface Opts {
  /** Difficulté 1..3 (défaut 1). */
  d?: number
  tuto?: boolean
  support?: string
  mono?: boolean
}

export function bank(role: RoleId) {
  let n = 0
  const base = (titre: string, consigne: string, o: Opts) => ({
    id: `${role}-${o.tuto ? 'tuto' : 't'}${++n}`,
    role,
    titre,
    consigne,
    difficulte: o.d ?? 1,
    tuto: o.tuto,
    support: o.support,
    mono: o.mono,
  })
  return {
    trier: (titre: string, consigne: string, cats: string[], items: [string, number][], o: Opts = {}): TrierTask => ({
      ...base(titre, consigne, o), kind: 'trier', cats, items,
    }),
    ordonner: (titre: string, consigne: string, items: string[], o: Opts & { ends?: [string, string] } = {}): OrdonnerTask => ({
      ...base(titre, consigne, o), kind: 'ordonner', items, ends: o.ends,
    }),
    composer: (titre: string, consigne: string, slots: string[], pieces: [string, number | null][], o: Opts = {}): ComposerTask => ({
      ...base(titre, consigne, o), kind: 'composer', slots, pieces,
    }),
    completer: (titre: string, consigne: string, text: string, o: Opts = {}): CompleterTask => ({
      ...base(titre, consigne, o), kind: 'completer', text,
    }),
    choisir: (titre: string, consigne: string, options: string[], answers: number[], o: Opts = {}): ChoisirTask => ({
      ...base(titre, consigne, o), kind: 'choisir', options, answers,
    }),
    trouver: (titre: string, consigne: string, lines: string[], answer: number, o: Opts = {}): TrouverTask => ({
      ...base(titre, consigne, o), kind: 'trouver', lines, answer,
    }),
    /** Pour les types spéciaux (atelier user stories). */
    raw: <T extends Task>(t: Omit<T, 'id' | 'role'> & { tuto?: boolean }): T => ({ ...t, id: `${role}-${t.tuto ? 'tuto' : 't'}${++n}`, role }) as T,
  }
}
