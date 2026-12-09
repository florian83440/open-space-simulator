import type { CTask, CtxEvent } from '@/logic/campaign'
import type { RoleId } from '@/data/roles'

// Pièces communes aux missions de la campagne (docs/campagne.md).

/** Acte 0 : Claire accueille dans la salle d'intégration, puis on rejoint son poste. */
export const BRIEFING_TASKS: CTask[] = [
  {
    id: '0.1', act: 0, role: 'all', title: 'Écouter Claire dans la salle d’intégration',
    how: ['Écoute Claire jusqu’au bout : appuie sur [[interact]] (ou « Suivant ») pour la suite.'],
    check: (c) => ['poste', 'decouverte', 'depart', 'fini'].includes(c.welcomeStep),
  },
  {
    id: '0.2', act: 0, role: 'all', title: 'Rejoindre ton poste dans l’open space',
    how: [
      'Installe-toi au poste de la salle (vise la chaise, [[interact]]), découvre ton bureau puis referme-le (Échap).',
      'Écoute Claire et clique sur « Rejoindre l’open space » : tu seras assis à ta place, îlot Courrier Sud.',
    ],
    check: (c) => c.welcomeStep === 'fini' && c.seat === 'desk',
  },
]

/** S'asseoir en salle de réunion. */
export const seatInMeeting = (id: string, act: number, title: string): CTask => ({
  id, act, role: 'all', title, where: 'meeting',
  how: [
    'Lève-toi ([[interact]] ou un pas), va dans une des salles de réunion vitrées au nord de l’étage.',
    'Vise une chaise autour de la table et appuie sur [[interact]] pour t’asseoir.',
  ],
  check: (c) => c.seat === 'meeting',
})

/** Part des critères remplis (0 à 1). */
export const part = (...ok: boolean[]) => ok.filter(Boolean).length / ok.length
/** Meilleure note parmi des réunions candidates. */
export const best = (evs: readonly CtxEvent[], f: (e: CtxEvent) => number) => Math.max(0, ...evs.map(f))
export const invites = (e: CtxEvent, roles: RoleId[]) => roles.every((r) => e.attendees.includes(r))
export const H = (h: number, m = 0) => h * 60 + m
