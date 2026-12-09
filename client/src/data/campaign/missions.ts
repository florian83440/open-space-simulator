import type { MissionDef } from '@/logic/campaign'
import { MISSION1 } from './mission1'
import { MISSION2 } from './mission2'

/** Missions jouables de la campagne. */
export const MISSIONS: readonly MissionDef[] = [MISSION1, MISSION2]

/** Arc complet (docs/campagne.md §2) : les suivantes arrivent plus tard. */
export const MISSIONS_TO_COME = [
  { n: 3, title: 'On construit', roles: 'Dev, DBA' },
  { n: 4, title: 'Ça passe ou ça casse', roles: 'QA (+ Dev)' },
  { n: 5, title: 'Mise en production', roles: 'DevOps' },
  { n: 6, title: 'Plus de réseau !', roles: 'Support, Admin' },
  { n: 7, title: 'Mail suspect', roles: 'Cyber' },
  { n: 8, title: 'Finale', roles: 'tous' },
] as const

export const missionById = (id: string) => MISSIONS.find((m) => m.id === id)
