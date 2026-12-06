import { ROLE_GUIDES } from '@/data/guides'
import { getRole, type Role, type RoleId } from '@/data/roles'
import { ZONES, type ZoneId } from '@/data/teams'

// Intégration du premier jour (pur). Chaque joueur commence seul dans la salle d'intégration, avec
// un seul poste et Claire, la directrice des projets : elle lui présente son rôle et l'organisation
// du projet, il découvre son poste, puis il est envoyé à sa place dans l'open space. L'intégration
// peut être passée.

export type WelcomeStep = 'accueil' | 'projet' | 'poste' | 'decouverte' | 'depart' | 'fini'

export interface WelcomeState {
  step: WelcomeStep
  /** Réplique courante dans l'étape. */
  line: number
}

export const WELCOME_START: WelcomeState = { step: 'accueil', line: 0 }

/** Étapes où Claire attend une action du joueur (s'asseoir, refermer le poste) plutôt qu'un « Suivant ». */
export const WAITING_STEPS: readonly WelcomeStep[] = ['poste', 'decouverte']

/** Une étape de la chaîne d'un lot : qui la fait et ce qu'elle produit (tableau de la salle). */
export interface ChainStep {
  who: readonly (RoleId | 'client')[]
  label: string
  what: string
}

/** La chaîne que suit chaque lot du projet TechShop (logic/project.ts). */
export const LOT_CHAIN: readonly ChainStep[] = [
  { who: ['client'], label: 'Client', what: 'exprime un besoin (mail)' },
  { who: ['ba'], label: 'BA', what: 'écrit la spec' },
  { who: ['po'], label: 'PO', what: 'story + sprint' },
  { who: ['dev', 'dba'], label: 'Dev · DBA', what: 'code PHP + requête SQL' },
  { who: ['qa'], label: 'QA', what: 'recette, valide' },
  { who: ['devops'], label: 'DevOps', what: 'met en production' },
  { who: ['client'], label: 'Client', what: 'tests d’acceptation' },
]

/** Rôles en appui des équipes (ils ne font pas une étape de la chaîne). */
export const SUPPORT_CHAIN: readonly RoleId[] = ['sm', 'admin', 'support', 'cyber']

/** La place du rôle dans le projet : de qui il reçoit le travail et à qui il le passe. */
const ROLE_PLACE: Record<RoleId, string> = {
  ba: 'Toi, tu es au début de la chaîne : tu reçois la demande du client et tu écris la spec. Tout le reste de l’équipe construit à partir de ton texte : une règle ratée chez toi devient un bug chez le client.',
  po: 'Toi, tu reçois la spec du BA, tu en fais une story avec ses critères et tu l’envoies au sprint. Sans toi, le Dev n’a rien à coder.',
  sm: 'Toi, tu ne fais pas une étape de la chaîne : tu organises l’équipe. C’est toi qui planifies le daily, qui suis le sprint et qui lèves les obstacles.',
  dev: 'Toi, tu reçois la story du PO et tu écris à la main la fonction PHP du lot. La QA teste ton code, puis le DevOps le met en production.',
  dba: 'Toi, tu écris la requête SQL dont chaque lot a besoin. Sans ta requête publiée, le lot ne peut pas partir en production.',
  qa: 'Toi, tu écris la recette à partir de la spec, en même temps que le Dev code. Ensuite tu valides son code, ou tu lui renvoies une anomalie.',
  devops: 'Toi, tu es au bout de la chaîne, pour les deux équipes : tu mets en production les lots validés par la QA. Le client teste alors pour de vrai ce que tu as livré.',
  admin: 'Toi, tu es en appui des deux équipes : réseau, serveurs, comptes et droits. Quand l’infrastructure tombe, tout le monde t’attend.',
  support: 'Toi, tu es en appui des deux équipes : tu aides les utilisateurs (comptes, postes, matériel) et tu passes à l’Admin ce qui touche l’infrastructure.',
  cyber: 'Toi, tu es en appui des deux équipes : tu surveilles les alertes de sécurité et tu protèges les données du client.',
}

/** « le Dev », « la QA », « l’Admin » (noms courts, comme dans l'open space). */
const withArticle = (id: RoleId) => {
  const court = getRole(id).court
  if (id === 'qa') return `la ${court}`
  return /^[AEIOU]/.test(court) ? `l’${court}` : `le ${court}`
}

/** « le BA, la QA et le client » : les interlocuteurs principaux du rôle (guide du métier). */
export function partners(role: RoleId): string {
  const names = ROLE_GUIDES[role].collabore.map((c) => (c.avec === 'client' ? 'le client' : withArticle(c.avec)))
  if (names.length < 2) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`
}

/** L'espace où le joueur s'installera (panneau suspendu au-dessus des postes). */
const spaceOf = (zone: ZoneId) => `ton espace, sous le panneau « ${ZONES[zone].nom} »`

/** Ce que dit Claire à chaque étape (rôle et espace du joueur glissés dans le texte). */
export function welcomeLines(step: WelcomeStep, role: Role, zone: ZoneId = 'a'): string[] {
  const transverse = zone === 'transverse'
  switch (step) {
    case 'accueil':
      return [
        'Bonjour et bienvenue chez TechCorp ! Je suis Claire Martin, directrice des projets. Avant de rejoindre l’open space, je t’explique ton rôle et comment le projet s’organise.',
        `Tu rejoins ${transverse ? 'le Pôle Aéropostale' : `l’équipe ${ZONES[zone].court}`} comme ${role.nom}. ${ROLE_GUIDES[role.id].metier}`,
        'Ici, personne ne te donne les réponses : tu fais le vrai travail, et les points montent avec ce qui marche vraiment chez le client.',
      ]
    case 'projet':
      return [
        'Notre client, TechShop, nous confie son API PHP : panier, livraison, commande… On la construit lot par lot. Regarde le tableau derrière moi.',
        'Chaque lot suit la même chaîne : le client exprime un besoin, le BA écrit la spec, le PO en fait une story, le Dev code et le DBA écrit la requête SQL, la QA teste, et le DevOps met en production. Le client vérifie alors ce qui est livré.',
        ROLE_PLACE[role.id],
        `Tu travailleras surtout avec ${partners(role.id)}. Chaque rôle est indispensable : si une étape bloque, tout le lot attend.`,
        transverse
          ? 'Deux équipes, Courrier Sud et Vol de Nuit, construisent l’API. Le Pôle Aéropostale — DevOps, administration, support et cybersécurité — sert les deux : tu travailles pour tout le monde.'
          : 'Deux équipes, Courrier Sud et Vol de Nuit, construisent l’API, et certains lots réutilisent le code de l’autre équipe : parlez-vous ! Le Pôle Aéropostale (DevOps, admin, support, cyber) vous sert toutes les deux.',
      ]
    case 'poste':
      return ['Ce poste est le tien pour la découverte : vise la chaise et appuie sur [[interact]] pour t’installer.']
    case 'decouverte':
      return [
        '« Mon poste » te dit ce que l’équipe attend de toi, et le « Guide du métier » explique ton rôle et chacun de tes outils. Fais le tour, puis referme le poste (Échap) pour me retrouver.',
      ]
    case 'depart':
      return [
        `Très bien ! Ta place t’attend dans l’open space, dans ${spaceOf(zone)}. Tu y retrouveras exactement le même bureau.`,
        'Là-bas : ton badge est dans la barre rapide (touche 3), le téléphone sur [[phone]], le sac sur [[bag]], et [[interact]] pour interagir ou parler à quelqu’un. Perdu ? F1. Et surtout : parle à ton équipe !',
      ]
    case 'fini':
      return []
  }
}

const NEXT: Record<WelcomeStep, WelcomeStep> = {
  accueil: 'projet',
  projet: 'poste',
  poste: 'decouverte',
  decouverte: 'depart',
  depart: 'fini',
  fini: 'fini',
}

/** Réplique suivante, ou étape suivante. Les étapes d'attente n'avancent que par l'action du joueur. */
export function nextLine(s: WelcomeState, role: Role, zone: ZoneId = 'a'): WelcomeState {
  if (s.step === 'fini' || WAITING_STEPS.includes(s.step)) return s
  if (s.line + 1 < welcomeLines(s.step, role, zone).length) return { ...s, line: s.line + 1 }
  return { step: NEXT[s.step], line: 0 }
}

/** Le joueur s'est installé au poste de la salle : il découvre son bureau. */
export function seated(s: WelcomeState): WelcomeState {
  return s.step === 'poste' ? { step: 'decouverte', line: 0 } : s
}

/** Le joueur a refermé le poste et s'est levé : Claire l'envoie dans l'open space. */
export function leftDesk(s: WelcomeState): WelcomeState {
  return s.step === 'decouverte' ? { step: 'depart', line: 0 } : s
}

/** Le poste de la salle ne se prend qu'une fois les explications données. */
export const mayUseOnboardingDesk = (s: WelcomeState) => s.step !== 'accueil' && s.step !== 'projet'

/** Répliques de Claire une fois l'intégration finie, quand on lui parle (G). */
export const MANAGER_LINES = [
  'Chaque rôle est indispensable : si une étape bloque, tout le lot attend. N’hésite pas à aller voir tes collègues.',
  'L’écran mural près du kanban te dit où en est le projet. Jette un œil de temps en temps.',
  'Une question sur ton rôle ? Le « Guide du métier » sur ton poste, ou la touche F1.',
  'Les points de l’équipe montent avec ce qui est vraiment livré et conforme chez le client.',
]
