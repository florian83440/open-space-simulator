import type { Task } from '@/logic/tasks'
import type { RoleId } from '../roles'
import { ADMIN_TASKS } from './admin'
import { BA_TASKS } from './ba'
import { CYBER_TASKS } from './cyber'
import { DBA_TASKS } from './dba'
import { DEV_TASKS } from './dev'
import { DEVOPS_TASKS } from './devops'
import { PO_TASKS } from './po'
import { QA_TASKS } from './qa'
import { SM_TASKS } from './sm'
import { SUPPORT_TASKS } from './support'

/** Projet du lobby (fixe pour l'instant ; tiré à la graine en V4). */
export const PROJECT = {
  name: 'TechShop',
  pitch: 'Boutique en ligne du client TechShop — sprint 12 : panier persistant et calcul de remise.',
}

export const TASKS: Record<RoleId, readonly Task[]> = {
  ba: BA_TASKS,
  po: PO_TASKS,
  sm: SM_TASKS,
  dev: DEV_TASKS,
  dba: DBA_TASKS,
  qa: QA_TASKS,
  devops: DEVOPS_TASKS,
  admin: ADMIN_TASKS,
  support: SUPPORT_TASKS,
  cyber: CYBER_TASKS,
}

export const tutoTasks = (role: RoleId) => TASKS[role].filter((t) => t.tuto)
export const bankTasks = (role: RoleId) => TASKS[role].filter((t) => !t.tuto)

export function findTask(id: string): Task | undefined {
  for (const list of Object.values(TASKS)) {
    const t = list.find((x) => x.id === id)
    if (t) return t
  }
  return undefined
}

/** Présentation du rôle à la première ouverture de « Mon poste » (docs/parcours-roles.md). */
export interface RoleIntro {
  presentation: string
  place: string
  /** Ce que reçoit / produit le rôle (affiché comme une chaîne). */
  recoit: string
  produit: string
}

export const ROLE_INTRO: Record<RoleId, RoleIntro> = {
  ba: {
    presentation: 'Tu es l’oreille du client. Tu recueilles le besoin, tu cadres le périmètre et tu rédiges des spécifications claires et testables. Sans toi, l’équipe code à l’aveugle.',
    place: 'Premier maillon de la chaîne : tout part de tes specs.',
    recoit: 'Mails et appels d’offre du client',
    produit: 'Spécifications → Product Owner',
  },
  po: {
    presentation: 'Tu portes la vision produit. Tu transformes les specs en user stories et tu priorises le backlog par valeur métier : c’est toi qui décides quoi faire d’abord.',
    place: 'Entre le besoin (BA) et la réalisation (Dev).',
    recoit: 'Spécifications du BA',
    produit: 'Backlog priorisé → Dev et Scrum Master',
  },
  sm: {
    presentation: 'Tu es l’huile dans les rouages. Tu organises les cérémonies, tu tiens l’emploi du temps et tu lèves les blocages. Tu ne décides pas du produit : tu fais tourner l’équipe.',
    place: 'À côté de la chaîne : tu fluidifies le travail de tout le monde.',
    recoit: 'Backlog du PO et capacité de l’équipe',
    produit: 'Planning et cadence → Dev et QA',
  },
  dev: {
    presentation: 'Tu construis le produit. Tu prends un ticket priorisé et tu écris le code qui répond à la story, en t’appuyant sur les specs. Tu corriges aussi les bugs remontés par la QA.',
    place: 'Au cœur de la réalisation.',
    recoit: 'Tickets du PO, specs du BA, bugs de la QA',
    produit: 'Fonctionnalités testables → QA',
  },
  qa: {
    presentation: 'Tu es le garde-fou de la qualité. Tu écris et joues les tests, tu vérifies les critères d’acceptation et tu remontes les anomalies. Rien n’est livré sans ton feu vert.',
    place: 'Entre le Dev et la livraison.',
    recoit: 'Fonctionnalités du Dev, critères du BA et du PO',
    produit: 'Anomalies → Dev ; feu vert → livraison',
  },
  dba: {
    presentation: 'Tu es le gardien des données. Tu conçois les tables, tu écris les requêtes SQL dont l’application a besoin et tu veilles à ce que les données restent justes, cohérentes et protégées.',
    place: 'À côté du Dev, dès que la spec est publiée : chaque lot a aussi besoin de ses données.',
    recoit: 'Spécifications (BA) et stories (PO)',
    produit: 'Requêtes SQL versionnées dans le dépôt → Dev et production',
  },
  devops: {
    presentation: 'Tu fais le pont entre le code et la production. Tu automatises le build, les tests et les déploiements (pipeline CI/CD), tu fournis les environnements de recette et tu mets en production en toute sécurité — avec un retour arrière prêt si ça casse.',
    place: 'Entre la validation (QA) et les utilisateurs : rien n’arrive en production sans passer par ton pipeline.',
    recoit: 'Commits du Dev, feu vert de la QA et du PO',
    produit: 'Versions en recette et en production ; un pipeline fiable',
  },
  admin: {
    presentation: 'Tu tiens l’infrastructure debout. Tu traites les incidents et les demandes (GLPI), tu gères les accès, les serveurs et le réseau. Les pannes tombent sur toi.',
    place: 'Socle de toute l’équipe : sans SI, personne ne travaille.',
    recoit: 'Incidents, pannes et demandes des autres rôles',
    produit: 'Un SI opérationnel (serveurs, réseau, comptes)',
  },
  support: {
    presentation: 'Tu es le premier contact des utilisateurs. Tu écoutes, tu enregistres le ticket, tu diagnostiques et tu résous les problèmes courants (niveaux 1 et 2). Ce qui te dépasse, tu l’escalades proprement à l’Admin, avec tout ce que tu as trouvé.',
    place: 'Au service de toute l’entreprise, en première ligne avant l’Admin.',
    recoit: 'Appels et tickets GLPI des utilisateurs',
    produit: 'Incidents résolus ou escaladés ; fiches de la base de connaissances',
  },
  cyber: {
    presentation: 'Tu protèges le SI. Tu surveilles, tu détectes et tu réponds aux attaques. Beaucoup de tes tâches arrivent sans prévenir, déclenchées par des attaquants.',
    place: 'En protection de toute la chaîne, avec l’Admin.',
    recoit: 'Alertes du SIEM et événements d’attaque',
    produit: 'Attaques contrées, SI durci',
  },
}

/** Chaîne de l'équipe affichée dans la présentation. */
export const CHAIN: readonly (RoleId | 'client')[] = ['client', 'ba', 'po', 'dev', 'dba', 'qa', 'devops']
/** Rôles en appui de toute la chaîne (organisation, infrastructure, sécurité). */
export const SUPPORT_ROLES: readonly RoleId[] = ['sm', 'admin', 'support', 'cyber']
