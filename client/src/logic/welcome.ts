import type { Role } from '@/data/roles'

// Accueil du premier jour (pur) : Claire, directrice des projets, reçoit le joueur dans le hall,
// l'emmène voir l'écran mural et le kanban, puis l'envoie s'installer à un poste. On apprend les
// commandes et son rôle en jouant ; l'accueil peut être passé.

export type WelcomeStep = 'accueil' | 'suivre' | 'ecran' | 'poste' | 'fini'

export interface WelcomeState {
  step: WelcomeStep
  /** Réplique courante dans l'étape. */
  line: number
}

export const WELCOME_START: WelcomeState = { step: 'accueil', line: 0 }

/** Ce que dit Claire à chaque étape (le rôle du joueur est glissé dans le texte). */
export function welcomeLines(step: WelcomeStep, role: Role): string[] {
  switch (step) {
    case 'accueil':
      return [
        `Bonjour et bienvenue chez TechCorp ! Je suis Claire Martin, directrice des projets. Tu rejoins l’équipe TechShop comme ${role.nom}.`,
        `Notre client, TechShop, nous confie son API PHP : panier, livraison, commande… L’équipe la construit lot par lot, et chacun a une étape que lui seul peut faire.`,
        'Ton badge est dans ta barre rapide (touche 3). Tes outils : téléphone (T), sac (I), et la touche G pour interagir ou parler à quelqu’un.',
      ]
    case 'suivre':
      return ['Suis-moi, je vais te montrer où l’on voit l’avancement du projet. (ZQSD pour marcher, la souris pour regarder.)']
    case 'ecran':
      return [
        'Cet écran montre chaque lot du projet et son étape, le dernier pipeline et ce qui tourne en production. Quand il passe au rouge, tout le monde s’arrête pour comprendre.',
        'Le kanban à côté recopie le sprint Jira : un post-it par ticket, la couleur dit si c’est une story, une tâche ou une anomalie.',
      ]
    case 'poste':
      return [
        'Maintenant, installe-toi à un poste libre : vise une chaise et appuie sur G.',
        `Sur ton poste, « Mon poste » te dit ce que l’équipe attend de toi, et le « Guide du métier » t’explique le rôle de ${role.nom} et tes outils.`,
        'Si tu es perdu, appuie sur F1. Et surtout : parle à ton équipe ! Bonne journée.',
      ]
    case 'fini':
      return []
  }
}

/** Étape suivante une fois toutes ses répliques lues (`suivre` avance quand on arrive à l'écran). */
const NEXT: Record<WelcomeStep, WelcomeStep> = { accueil: 'suivre', suivre: 'ecran', ecran: 'poste', poste: 'fini', fini: 'fini' }

/** Réplique suivante, ou étape suivante. L'étape `suivre` attend `arrived()`. */
export function nextLine(s: WelcomeState, role: Role): WelcomeState {
  if (s.step === 'suivre' || s.step === 'fini') return s
  if (s.line + 1 < welcomeLines(s.step, role).length) return { ...s, line: s.line + 1 }
  return { step: NEXT[s.step], line: 0 }
}

/** Le joueur a rejoint Claire devant l'écran. */
export function arrived(s: WelcomeState): WelcomeState {
  return s.step === 'suivre' ? { step: 'ecran', line: 0 } : s
}

/** Le joueur s'est installé à un poste : l'accueil est terminé. */
export function seated(s: WelcomeState): WelcomeState {
  return s.step === 'fini' ? s : { step: 'fini', line: 0 }
}

/** Répliques de Claire une fois l'accueil fini, quand on lui parle (G). */
export const MANAGER_LINES = [
  'Chaque rôle est indispensable : si une étape bloque, tout le lot attend. N’hésite pas à aller voir tes collègues.',
  'L’écran mural près du kanban te dit où en est le projet. Jette un œil de temps en temps.',
  'Une question sur ton rôle ? Le « Guide du métier » sur ton poste, ou la touche F1.',
  'Les points de l’équipe montent avec ce qui est vraiment livré et conforme chez le client.',
]
