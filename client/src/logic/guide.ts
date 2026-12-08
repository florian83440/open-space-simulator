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
  /** Autres travaux du rôle en attente (incident, ticket, mission…), urgents d'abord. */
  missions?: Mission[]
}

/** Travail hors lots du projet : chacun a sa marche à suivre (`MISSION_HOW`). */
export type MissionKind = 'incident-support' | 'incident-admin' | 'attack' | 'network' | 'ad' | 'fieldwork' | 'envconfig' | 'request' | 'daily-sm'

export interface Mission {
  kind: MissionKind
  text: string
  /** Appli du poste où ça se passe… */
  app?: string
  appName?: string
  /** …ou lieu de l'étage où aller (salle serveurs, poste d'un collègue). */
  place?: string
  /** Passe avant le travail du projet (panne, attaque). */
  urgent?: boolean
}

/** Comment faire avancer le projet dans l'outil du rôle, étape par étape (forme uniquement). */
export const PROJECT_STEPS: Partial<Record<RoleId, string[]>> = {
  ba: [
    'Ouvre « Mon poste › Mon travail » : le mail du client y est recopié.',
    'Classe chaque phrase du mail (règle, contexte ou hors périmètre).',
    'Pour chaque règle, choisis la formulation testable qui lui correspond.',
    'Chiffre les exemples (le résultat attendu, calculé à la main).',
    'Publie la spec : elle part dans Confluence et le PO peut commencer.',
  ],
  po: [
    'Ouvre « Mon poste › Mon travail » et relis la spec du BA (aussi dans Confluence).',
    'Compose la story : rôle, action, bénéfice.',
    'Coche les critères d’acceptation que tu retiens.',
    'Estime la story, puis envoie-la dans le sprint (Jira).',
  ],
  dev: [
    'Lis la story dans Jira (fichier et signature de la fonction) et les règles dans la spec Confluence.',
    'Dans VS Code, ouvre le fichier du lot (pas de fichier ? « + Fichier » dans l’Explorateur).',
    'Écris la fonction, enregistre (Ctrl+S), essaie-la dans le terminal : php -r "var_dump(maFonction(…));"',
    'Lance composer test : un cas rouge montre où le code s’écarte de la spec.',
    'Valide (commit) sur main dans le panneau Git : le pipeline se lance tout seul.',
  ],
  qa: [
    'Ouvre Tests › Recette des lots et choisis le lot.',
    'Ajoute des cas d’après la spec : entrées → résultat attendu.',
    'Publie la recette, puis exécute-la sur main.',
    'Tout est vert : valide la recette. Un cas échoue : déclare l’anomalie au Dev.',
  ],
  dba: [
    'Ouvre Base de données, choisis le lot et lis son besoin de données.',
    'Explore les tables, puis écris ta requête.',
    'Exécute-la sur la base de développement (Ctrl+Entrée) et compare au besoin.',
    'Publie-la dans le dépôt : sans elle, le lot ne part pas en production.',
  ],
  devops: [
    'Ouvre Pipelines et repère le dernier pipeline de main.',
    'Vérifie qu’il est vert et que la QA a validé la recette du lot.',
    'Déclenche le job manuel « deploy-production ».',
    'Suis la mise en production dans Environnements (retour arrière possible).',
  ],
}

/** La même aide en une phrase (astuces des fenêtres). */
export const PROJECT_HELP: Partial<Record<RoleId, string>> = Object.fromEntries(
  Object.entries(PROJECT_STEPS).map(([r, steps]) => [r, steps.join(' ')]),
)

/** Marche à suivre de chaque travail hors projet (forme uniquement, jamais la réponse). */
export const MISSION_HOW: Record<MissionKind, string[]> = {
  'incident-support': [
    'Lis le ticket de l’incident dans GLPI : quels postes se plaignent, de quoi.',
    'Quitte ton poste (Échap), va à un poste touché, vise-le et appuie sur [[interact]] « Dépanner le réseau de ce poste ».',
    'Regarde le constat physique et teste dans l’invite de commandes (ipconfig, ping, nslookup).',
    'Teste d’autres postes pour mesurer la portée, puis escalade une seule fois avec ton diagnostic.',
  ],
  'incident-admin': [
    'Lis le ticket et le diagnostic du support dans GLPI.',
    'Va en salle serveurs (badge), vise le switch de la baie et appuie sur [[interact]], onglet « Production ».',
    'Compare la configuration à ce que chaque îlot devrait avoir, corrige, puis enregistre (write memory).',
    'Clôture l’incident : une seule clôture, le score s’affiche.',
  ],
  attack: [
    'Ouvre le SIEM : le bandeau d’incident est en haut.',
    'Filtre le flux pour retrouver les événements suspects, avant et après l’alerte.',
    'Remplis la fiche de réponse : type d’attaque, IP, compte, hôte, mesures.',
    'Rédige ton rapport et clôture : une seule fois.',
  ],
  network: [
    'Lis ton bon d’intervention dans GLPI (le ticket qui t’est assigné).',
    'Va en salle serveurs (badge), vise l’équipement de la baie (switch ou pare-feu) et appuie sur [[interact]].',
    'Fais la configuration demandée (console, brassage ou interface web), puis enregistre ou applique.',
    'Clôture le bon d’intervention : une seule clôture, le score s’affiche.',
  ],
  ad: [
    'Ouvre Active Directory : la mission est dans le bandeau du haut (et dans ton ticket GLPI).',
    'Retrouve dans l’arborescence les comptes, groupes ou partages concernés.',
    'Fais ce qui est demandé, rien de plus.',
    'Clique sur « Clôturer la mission » : une seule fois.',
  ],
  fieldwork: [
    'Lis le ticket GLPI : qui, où, quel symptôme.',
    'Quitte ton poste (Échap), va voir la personne, vise-la et appuie sur [[interact]] : diagnostic et actions.',
    'Il faut du matériel ? Va au stock informatique (dans le hall), une pièce à la fois, et rapporte l’ancienne.',
    'Mets à jour les fiches du parc dans GLPI, écris le suivi, puis résous ou escalade.',
  ],
  envconfig: [
    'Ouvre Pipelines › Environnements : la demande est dans le bandeau.',
    'Lis la configuration de l’environnement concerné et teste son démarrage : le message d’erreur dit ce qui coince.',
    'Change seulement ce qui est nécessaire, puis reteste.',
    'Clôture la demande : une seule fois.',
  ],
  request: [
    'Ouvre la demande : un mail non lu dans Outlook, ou un ticket qui t’est assigné dans GLPI.',
    'Lis-la jusqu’au bout (qui demande, quoi, pour quand).',
    'Choisis ta réponse : une seule possible, le score s’affiche ensuite.',
  ],
  'daily-sm': [
    'Ouvre Outlook › Calendrier.',
    'Crée une réunion de type « Daily stand-up » : heure, salle et invités (toute l’équipe).',
    'Enregistre : elle se répète chaque jour ouvré et l’équipe y est connectée d’office à l’heure.',
  ],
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
  /** Comment faire le travail du moment (vide : afficher les étapes de prise de poste). */
  comment: string[]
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
  let comment: string[] = []
  // Travail du moment : une urgence (panne, attaque), sinon le projet, sinon une autre mission.
  const missions = s.missions ?? []
  const urgent = missions.find((m) => m.urgent)
  const projectJob = s.todo ? { text: s.todo.text, app: s.todo.app, appName: s.todo.appName, steps: PROJECT_STEPS[s.role] ?? [] } : null
  const otherJob = (m: Mission | undefined) => (m ? { ...m, steps: MISSION_HOW[m.kind] } : null)
  const job: (Omit<Mission, 'kind'> & { steps: string[] }) | null = otherJob(urgent) ?? projectJob ?? otherJob(missions[0])
  // Un exercice d'entraînement en cours passe avant une mission ordinaire (pas avant le projet ni une urgence).
  const training = inWork && !!s.task && !s.validated
  const showJob = !!job && (!!urgent || !!projectJob || !training)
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
  } else if (s.introSeen && job && showJob) {
    // Travail du moment : on dit où aller et comment s'y prendre, jamais quoi répondre.
    objectif = (job.urgent ? 'Urgent : ' : '') + job.text
    comment = job.steps
    action = job.place
      ? `Ça se passe ${job.place}. Suis les étapes ci-dessous.`
      : job.app && s.pcApp === job.app
        ? 'Tu es dans le bon outil : suis les étapes ci-dessous.'
        : job.app
          ? `Ouvre ${job.appName ?? job.app} : bouton Bureau (en bas à gauche), puis son icône. Puis suis les étapes ci-dessous.`
          : 'Suis les étapes ci-dessous.'
  } else if (s.introSeen && project && !(inWork && s.task && !s.validated)) {
    objectif = 'Rien en attente pour ton rôle'
    action =
      'Regarde « Mon poste › Projet de l’équipe » : qui est bloqué ? Va en parler (téléphone, mail ou de vive voix). En attendant, l’onglet « Entraînement » propose des exercices.'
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
  return { objectif, action, etapes, comment, astuce: ROLE_TIP[s.role] }
}
