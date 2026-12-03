import type { RoleId } from './roles'
import type { ZoneId } from './teams'

// Collègues PNJ de l'open space : ils travaillent pour d'autres équipes de TechCorp (pas sur
// TechShop). Leurs répliques montrent les bons réflexes du métier, sans jamais donner de réponse.
// S'y ajoutent les managers PNJ (non jouables) du bureau de la direction des projets : un chef de
// projet par équipe et la responsable du Pôle Aéropostale. Ils ont une routine (kanban et écran de
// leur équipe, tour des postes) et parlent de pilotage de projet, jamais des réponses.

export interface Colleague {
  id: string
  name: string
  /** Métier tenu (absent pour les managers, qui ne jouent pas de rôle de l'équipe). */
  role?: RoleId
  /** Métier affiché. */
  job: string
  team: string
  /** Couleur du haut (rappel du métier). */
  shirt: string
  /** Poste attitré : « îlot,place » (voir desks.ts), ou « direction,n » au bureau de la direction. */
  seat: string
  /** Répliques ordinaires, dites tour à tour. */
  lines: string[]
  /** Routine d'un manager : lieux préférés (id → multiplicateur) et espace dont il va voir les membres. */
  routine?: { prefer: Record<string, number>; visits: ZoneId }
}

export const COLLEAGUES: readonly Colleague[] = [
  {
    id: 'amandine', name: 'Amandine Leroy', role: 'qa', job: 'Testeuse', team: 'équipe Mobile', shirt: '#1a9e6b', seat: '0,1',
    lines: [
      'Je commence toujours par les valeurs limites : pile sur le seuil, juste avant, juste après. C’est là que les bugs se cachent.',
      'Mon résultat attendu, je le prends dans la spec. Jamais dans ce que renvoie le code !',
      'Quand un test échoue, je décris l’entrée, l’attendu et l’obtenu. Le dev gagne un temps fou.',
      'Je rejoue toute ma recette après chaque correction : on ne sait jamais ce qu’un correctif a cassé ailleurs.',
    ],
  },
  {
    id: 'romain', name: 'Romain Faure', role: 'ba', job: 'Business Analyst', team: 'équipe Paiement', shirt: '#e8590c', seat: '0,4',
    lines: [
      'Dans un mail client, la moitié des phrases, c’est du contexte. Mon boulot, c’est de trouver les vraies règles.',
      '« Rapide », « simple », « joli »… ce n’est pas testable. Je demande toujours un chiffre.',
      'Je mets toujours un exemple chiffré dans mes specs. Le dev et la QA s’en servent tout de suite.',
      'Quand le client demande un truc en plus, je le note « hors périmètre ». Sinon le lot n’en finit jamais.',
    ],
  },
  {
    id: 'chloe', name: 'Chloé Garnier', role: 'po', job: 'Product Owner', team: 'équipe Mobile', shirt: '#9333ea', seat: '1,0',
    lines: [
      'Une bonne story, ça part de l’utilisateur : « En tant que… je veux… afin de… ».',
      'Mon backlog, je le trie par valeur pour le client, pas par envie de l’équipe.',
      'Si un critère d’acceptation ne se vérifie pas, ce n’est pas un critère.',
      'Je dis non souvent. Prioriser, c’est surtout choisir ce qu’on ne fait pas maintenant.',
    ],
  },
  {
    id: 'lucas', name: 'Lucas Mercier', role: 'dev', job: 'Développeur', team: 'équipe Paiement', shirt: '#0f6cbd', seat: '1,5',
    lines: [
      'Avant de coder, je relis la spec. Et si une règle est floue, je vais voir le BA plutôt que deviner.',
      'Je teste ma fonction dans le terminal avec les exemples de la spec avant de commiter.',
      'Petit commit, message clair : « fix(panier): … ». Dans trois mois, tu me remercieras.',
      'Si une fonction existe déjà, je l’appelle. Copier-coller un calcul, c’est corriger deux fois le même bug.',
    ],
  },
  {
    id: 'yasmine', name: 'Yasmine Haddad', role: 'cyber', job: 'Analyste sécurité', team: 'centre de sécurité', shirt: '#c92a2a', seat: '2,2',
    lines: [
      'Un mail qui presse et demande ton mot de passe ? Regarde bien l’adresse de l’expéditeur.',
      'Je traite les alertes par gravité, pas par ordre d’arrivée.',
      'Verrouille ta session quand tu te lèves. Même pour un café.',
      'Une saisie utilisateur, ça se vérifie toujours avant de s’en servir.',
    ],
  },
  {
    id: 'bastien', name: 'Bastien Roche', role: 'sm', job: 'Scrum Master', team: 'équipe Paiement', shirt: '#f0a500', seat: '3,3',
    lines: [
      'Au daily : hier, aujourd’hui, ce qui bloque. Quinze minutes, pas plus.',
      'Mon rôle, ce n’est pas de faire le travail des autres, c’est d’enlever ce qui les bloque.',
      'Un ticket qui ne bouge pas depuis deux jours sur le kanban, je vais voir la personne.',
      'Une bonne rétro, c’est une action concrète à tester au prochain sprint.',
    ],
  },
  {
    id: 'mehdi', name: 'Mehdi Laurent', role: 'admin', job: 'Administrateur systèmes', team: 'infrastructure', shirt: '#2f9e44', seat: '4,1',
    lines: [
      'Chaque intervention a son ticket. Sans ticket, personne ne sait ce qui a été fait.',
      'Je donne les droits strictement nécessaires. Le reste, on le demande.',
      'Avant de clôturer un ticket, je vérifie avec l’utilisateur que c’est vraiment réglé.',
      'La doc du brassage doit suivre la réalité. Sinon, au prochain incident, on cherche des heures.',
    ],
  },
  {
    id: 'elodie', name: 'Élodie Vasseur', role: 'devops', job: 'Ingénieure DevOps', team: 'plateforme', shirt: '#6741d9', seat: '5,4',
    lines: [
      'Pipeline rouge ? Je lis le journal du job avant de relancer quoi que ce soit.',
      'En production, je ne mets que ce qui a été validé en recette.',
      'Un retour arrière prêt avant chaque mise en production : c’est mon assurance.',
      'Tout ce qui se fait deux fois à la main mérite d’être automatisé.',
    ],
  },
  ...MANAGERS_DEF(),
]

/** Managers PNJ assis au bureau de la direction (dans l'ordre des postes de MANAGER_DESKS). */
function MANAGERS_DEF(): Colleague[] {
  return [
    {
      id: 'isabelle', name: 'Isabelle Roussel', job: 'Cheffe de projet', team: 'équipe Courrier Sud', shirt: '#343a40', seat: 'direction,0',
      routine: { prefer: { 'kanban-a': 6, 'ecran-a': 6, collegue: 4 }, visits: 'a' },
      lines: [
        'Mon métier, c’est le planning, les risques et la relation avec le client. Le « comment », c’est l’équipe qui le décide.',
        'Un risque annoncé tôt, c’est un problème qu’on peut encore éviter. Annoncé la veille, c’est une crise.',
        'Chaque matin je regarde l’écran de l’équipe : un lot bloqué depuis hier, c’est là que je peux aider.',
        'Quand deux équipes partagent du code, on se met d’accord tôt sur ce qu’on échange. Après, ça coûte cher.',
      ],
    },
    {
      id: 'antoine', name: 'Antoine Lebrun', job: 'Chef de projet', team: 'équipe Vol de Nuit', shirt: '#7c5a3a', seat: 'direction,1',
      routine: { prefer: { 'kanban-b': 6, 'ecran-b': 6, collegue: 4 }, visits: 'b' },
      lines: [
        'Le client ne voit qu’une chose : ce qui tourne en production. Le reste, c’est notre cuisine.',
        'Une estimation n’est pas une promesse. Mais si elle dérape, je veux le savoir tout de suite.',
        'Le Scrum Master protège l’équipe, moi je négocie avec le client. Chacun son métier.',
        'Si vous dépendez de l’autre équipe, allez la voir. Un message vaut mieux qu’une semaine d’attente.',
      ],
    },
    {
      id: 'nadia', name: 'Nadia Benhamou', job: 'Responsable de la production', team: 'Pôle Aéropostale', shirt: '#1864ab', seat: 'direction,2',
      routine: { prefer: { 'ecran-a': 3, 'ecran-b': 3, imprimante: 2, collegue: 4 }, visits: 'transverse' },
      lines: [
        'Mon pôle sert les deux équipes : production, réseau, support, sécurité. On priorise par impact sur le client.',
        'Une mise en production, ça se prépare : pipeline vert, recette validée, retour arrière prévu.',
        'Un ticket bien rempli, c’est une panne réglée deux fois plus vite. Qui, quoi, depuis quand.',
        'La sécurité, ce n’est pas une étape à la fin du projet : ça se joue à chaque commit.',
      ],
    },
  ]
}

/** Managers PNJ (bureau de la direction), dans l'ordre des postes. */
export const MANAGERS = (): readonly Colleague[] => COLLEAGUES.filter((c) => c.seat.startsWith('direction,'))

/** Claire Martin, directrice des projets : elle accueille le joueur dans le hall. */
export const MANAGER = { id: 'claire', name: 'Claire Martin', job: 'Directrice des projets', team: 'TechCorp', shirt: '#495057' } as const

/** Nom et métier de quelqu'un à qui l'on peut parler (collègue ou Claire). */
export function speaker(id: string): { name: string; job: string; team: string; shirt: string } | undefined {
  return id === MANAGER.id ? MANAGER : getColleague(id)
}

export function colleagueAtSeat(seat: string): Colleague | undefined {
  return COLLEAGUES.find((c) => c.seat === seat)
}

export function colleagueByShirt(shirt: string | null): Colleague | undefined {
  return shirt ? COLLEAGUES.find((c) => c.shirt === shirt) : undefined
}

export function getColleague(id: string): Colleague | undefined {
  return COLLEAGUES.find((c) => c.id === id)
}

/** Ce que tout le monde commente quand il se passe quelque chose dans l'open space. */
export const SITUATION_LINES = {
  incident: [
    'Vous avez vu l’écran ? Il y a une anomalie en production chez TechShop.',
    'Incident en prod… Le plus urgent, c’est de comprendre quelle règle n’est pas respectée.',
    'Un bug en production, ça se corrige, puis ça se reteste. Pas de mise en prod à l’aveugle.',
  ],
  pipeline: [
    'Votre pipeline est rouge. Quelqu’un a lu le journal du job ?',
    'Tant que le pipeline est rouge, rien ne part en production chez vous.',
  ],
  livraison: [
    'Bien joué pour la mise en production ! Le client a validé.',
    'Un lot de plus en production chez TechShop, ça fait plaisir.',
  ],
} as const
