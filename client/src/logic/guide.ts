// Guide « Que faire ? » : l'objectif du moment et les étapes, déduits de l'état du joueur.
// Il guide la FORME (où cliquer, quel outil ouvrir), jamais le fond (la bonne réponse).

import type { RoleId } from '@/data/roles'
import type { TaskKind } from './tasks'

export interface GuideInput {
  role: RoleId
  pcOpen: boolean
  /** Appli ouverte sur le poste (null = bureau). */
  pcApp: string | null
  /** Nom de l'appli ouverte, pour le message. */
  pcAppName?: string
  /** Invite de visée en cours (« Poste occupé », « S'installer… »). */
  prompt: { label: string; can: boolean }
  /** Assis hors poste fixe (réunion, canapé…) : lieu, sinon null. */
  seatedAt?: string | null
  introSeen: boolean
  tutoDone: number
  tutoTotal: number
  task: { kind: TaskKind; tuto: boolean; multi?: boolean } | null
  complete: boolean
  validated: boolean
  /** Intégration du premier jour en cours (salle d'intégration, avec Claire) : où en est le joueur. */
  onboarding?: 'ecoute' | 'poste' | 'depart' | null
  /** Prochain travail du rôle sur le projet (null : rien en attente). */
  todo?: { text: string; app: string; appName: string } | null
}

/** Comment faire avancer le projet dans l'outil du rôle (forme uniquement). */
export const PROJECT_HELP: Partial<Record<RoleId, string>> = {
  ba: 'Dans « Mon poste › Mon travail » : classe chaque phrase du mail, choisis la formulation de chaque règle, chiffre les exemples, puis publie la spec.',
  po: 'Dans « Mon poste › Mon travail » : relis la spec, compose la story, coche les critères, estime, puis envoie-la dans le sprint.',
  dev: 'Lis la story (Jira) et la spec (Confluence), écris la fonction dans le fichier du lot, Ctrl+S, essaie-la avec php -r dans le terminal, puis valide (commit) dans le panneau Git. La fonction existe déjà ? Lance composer test : un cas rouge montre où elle s’écarte de la spec.',
  qa: 'Dans Tests › Recette des lots : ajoute des cas (entrées → résultat attendu) d’après la spec, publie-les, exécute-les sur main, puis valide la recette ou déclare une anomalie.',
  dba: 'Dans Base de données : choisis le lot, lis son besoin de données, écris ta requête, exécute-la (Ctrl+Entrée) sur la base de développement, puis publie-la dans le dépôt. Sans elle, le lot ne part pas en production.',
  devops: 'Dans Pipelines : ouvre le dernier pipeline vert de main et déclenche le job manuel « deploy-production ».',
}

export interface GuideStep {
  t: string
  done: boolean
  current: boolean
}

export interface Guide {
  objectif: string
  action: string
  etapes: GuideStep[]
  astuce: string
}

/** Comment manipuler chaque type de tâche (forme uniquement). */
export const KIND_HELP: Record<TaskKind, string> = {
  trier: 'Clique sur une étiquette, puis sur la colonne où la ranger. Clique sur une étiquette déjà rangée pour la remettre dans la réserve.',
  ordonner: 'Utilise les flèches ▲ ▼ pour monter ou descendre chaque ligne jusqu’à l’ordre qui te semble juste.',
  composer: 'Clique sur une pièce, puis sur l’emplacement à remplir. Clique sur un emplacement rempli pour le vider.',
  completer: 'Choisis un mot dans chaque liste déroulante du texte.',
  choisir: 'Clique sur la réponse que tu retiens.',
  trouver: 'Clique sur la ligne que tu penses en cause. Tu peux changer d’avis avant de valider.',
  stories: 'Clique sur une pièce (rôle, action ou bénéfice), puis sur l’emplacement de même couleur dans une des 3 stories.',
}

/** Où trouver de l'information utile pour chaque métier (outils du poste). */
export const ROLE_TIP: Record<RoleId, string> = {
  ba: 'Les demandes du client arrivent dans Outlook ; les specs et le modèle de spécification sont dans Confluence.',
  po: 'Le backlog et le tableau du sprint sont dans Jira ; les specs du BA sont dans Confluence.',
  sm: 'L’emploi du temps de l’équipe est dans Outlook (Calendrier, vue Équipe) ; l’avancement est dans le tableau Jira.',
  dev: 'Le code PHP est dans VS Code (terminal : php -r, composer test) ; les stories et anomalies dans Jira ; les règles dans la spec (Confluence).',
  qa: 'Les campagnes de test sont dans l’appli Tests ; les anomalies se déclarent dans Jira.',
  dba: 'La base TechShop (tables, données de développement) et tes requêtes sont dans Base de données ; les règles de chaque lot dans la spec Confluence.',
  devops: 'Les pipelines CI/CD et les environnements (recette, production) sont dans Pipelines ; le code et sa config sont dans VS Code ; l’état des serveurs est dans Supervision.',
  admin: 'Les incidents et demandes sont dans GLPI ; l’état des serveurs est dans Supervision.',
  support: 'Les tickets des utilisateurs sont dans GLPI ; les procédures (fiches) dans Confluence ; l’état des serveurs dans Supervision.',
  cyber: 'Les alertes de sécurité arrivent dans le SIEM ; les incidents se suivent dans GLPI.',
}

/** Intégration du premier jour : objectif et action selon l'étape. */
const ONBOARDING_HELP = {
  ecoute: ['Écoute Claire, la directrice des projets', 'Elle t’explique ton rôle et l’organisation du projet : appuie sur [[interact]] (ou « Suivant ») pour la suite. Le tableau derrière elle montre la chaîne d’un lot et ta place dedans.'],
  poste: ['Installe-toi au poste de la salle', 'Vise la chaise du bureau avec le réticule ([[fwd]][[left]][[back]][[right]] pour marcher, souris pour regarder) et appuie sur [[interact]].'],
  depart: ['Rejoins l’open space', 'Écoute Claire jusqu’au bout, puis clique sur « Rejoindre l’open space » : tu seras installé à ta place, dans l’espace de ton équipe.'],
} as const

export function guideFor(s: GuideInput): Guide {
  const inWork = s.pcOpen && s.pcApp === 'work'
  const tutoFinished = s.tutoTotal > 0 && s.tutoDone >= s.tutoTotal
  const project = s.todo !== undefined
  const etapesDef = [
    { t: 'S’installer à un poste libre (ou s’asseoir et ouvrir son portable)', done: s.pcOpen },
    { t: 'Ouvrir « Mon poste »', done: s.introSeen || inWork },
    { t: 'Lire la présentation de ton rôle', done: s.introSeen },
    ...(project
      ? [{ t: 'Faire ta part du projet (ton maillon de la chaîne)', done: false }]
      : [
          { t: `Faire les tâches tuto (${Math.min(s.tutoDone, s.tutoTotal)}/${s.tutoTotal})`, done: tutoFinished },
          { t: 'Enchaîner les tâches du jour', done: false },
        ]),
  ]
  const cur = etapesDef.findIndex((e) => !e.done)
  const etapes = etapesDef.map((e, i) => ({ ...e, current: i === cur }))

  let objectif: string
  let action: string
  if (s.onboarding && !s.pcOpen) {
    const ob = ONBOARDING_HELP[s.onboarding]
    objectif = ob[0]
    action = ob[1]
  } else if (!s.pcOpen) {
    objectif = s.seatedAt ? 'Ouvre ton portable' : 'Installe-toi à un poste'
    action = s.seatedAt
      ? `Tu es assis (${s.seatedAt}) : appuie sur 1 pour ouvrir ton portable, [[phone]] pour ton téléphone, [[interact]] pour te lever.`
      : s.prompt.label === 'Poste occupé'
        ? 'Ce poste est déjà occupé : cherches-en un autre dont l’écran est libre.'
        : s.prompt.can
          ? 'Tu vises un poste libre : appuie sur [[interact]] pour t’asseoir.'
          : 'Approche-toi d’un bureau, vise son écran avec le réticule ([[fwd]][[left]][[back]][[right]] pour marcher, souris pour regarder) puis appuie sur [[interact]]. Tu peux aussi t’asseoir ailleurs et sortir ton portable (touche 1).'
  } else if (s.introSeen && s.todo) {
    // Travail du projet : on dit où aller et comment s'y prendre, jamais quoi répondre.
    objectif = s.todo.text
    action =
      s.pcApp === s.todo.app
        ? (PROJECT_HELP[s.role] ?? 'Fais avancer ce lot avec ton outil.')
        : `Ouvre ${s.todo.appName} : bouton Bureau (en bas à gauche), puis son icône. ${PROJECT_HELP[s.role] ?? ''}`
  } else if (s.introSeen && project && !(inWork && s.task && !s.validated)) {
    objectif = 'Rien en attente pour ton rôle'
    action =
      'Regarde « Mon poste › Projet de l’équipe » : qui est bloqué ? Va en parler (chat H, téléphone T, ou de vive voix). En attendant, l’onglet « Entraînement » propose des exercices.'
  } else if (!inWork && (!s.introSeen || !s.task || !s.validated)) {
    objectif = 'Ouvre « Mon poste »'
    action = s.pcApp
      ? `Tu es dans ${s.pcAppName ?? 'une appli'}. Clique sur le bouton Bureau (en bas à gauche) puis sur l’icône « Mon poste ».`
      : 'Clique sur l’icône « Mon poste » (en haut à gauche du bureau) : tes tâches t’y attendent.'
  } else if (!inWork) {
    objectif = 'Reviens à « Mon poste » pour la suite'
    action = 'Clique sur le bouton Bureau (en bas à gauche) puis sur « Mon poste ».'
  } else if (!s.introSeen) {
    objectif = 'Découvre ton rôle'
    action = 'Lis ta présentation, puis clique sur « C’est parti ».'
  } else if (!s.task) {
    objectif = 'Aucune tâche pour l’instant'
    action = 'Reviens plus tard : de nouvelles tâches arriveront.'
  } else if (s.validated) {
    objectif = 'Tâche terminée'
    action = 'Regarde ton score puis clique sur « Tâche suivante ».'
  } else if (s.complete && s.task.kind !== 'ordonner') {
    objectif = s.task.tuto ? 'Valide ta tâche tuto' : 'Valide ta tâche'
    action = 'Relis-toi, puis clique sur « Valider ». Une seule tentative : le score s’affiche ensuite.'
  } else {
    objectif = s.task.tuto ? `Tâche tuto ${s.tutoDone + 1}/${s.tutoTotal}` : 'Réalise ta tâche'
    action = s.task.kind === 'choisir' && s.task.multi ? 'Coche toutes les réponses que tu retiens (plusieurs sont possibles).' : KIND_HELP[s.task.kind]
    if (s.task.kind === 'ordonner') action += ' Puis clique sur « Valider ».'
  }
  return { objectif, action, etapes, astuce: ROLE_TIP[s.role] }
}
