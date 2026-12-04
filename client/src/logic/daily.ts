// Daily stand-up (pur, portable serveur) : tour de parole et interventions scriptées des membres.
// Le Scrum Master anime ; quand ce n'est pas un joueur, il donne la parole dans l'ordre, à heure fixe.

import type { RoleId } from '@/data/roles'
import { DAILY_REAL_SECONDS } from './clock'
import { hashString } from './random'

/** Parole d'ouverture et de clôture du SM (s). */
export const SM_INTRO = 7
export const SM_OUTRO = 7

/** Ordre de passage (autour de la table), sans le Scrum Master qui anime. */
export const DAILY_ORDER: readonly RoleId[] = ['ba', 'po', 'dev', 'dba', 'qa', 'devops', 'admin', 'support', 'cyber']

/** Qui a la parole à `t` secondes du début, quand le SM est automatique. */
export function autoFloor(members: readonly RoleId[], t: number, total = DAILY_REAL_SECONDS): RoleId | null {
  if (t < 0 || t >= total) return null
  if (t < SM_INTRO || t >= total - SM_OUTRO) return 'sm'
  const order = members.filter((m) => m !== 'sm')
  if (!order.length) return 'sm'
  const slot = (total - SM_INTRO - SM_OUTRO) / order.length
  return order[Math.min(order.length - 1, Math.floor((t - SM_INTRO) / slot))]!
}

export interface DailyUpdate {
  hier: string
  aujourdhui: string
  blocage: string
  /** Résumé d'une ligne pour le compte rendu du SM. */
  note: string
}

const U = (hier: string, aujourdhui: string, blocage: string, note: string): DailyUpdate => ({ hier, aujourdhui, blocage, note })

/** Interventions possibles par rôle (ancrées dans le projet TechShop). */
export const UPDATES: Record<RoleId, readonly DailyUpdate[]> = {
  ba: [
    U('Compte rendu de l’atelier avec Marc (TechShop).', 'Je rédige la spec du paiement en 3 fois.', 'J’attends les plafonds de paiement du client.', 'spec paiement 3× ; attend plafonds client'),
    U('Relecture des critères d’acceptation du panier.', 'Atelier de cadrage avec le PO.', 'Aucun.', 'atelier de cadrage avec le PO'),
  ],
  po: [
    U('J’ai priorisé le backlog du sprint 12.', 'Je découpe TS-45 « payer par carte » en stories.', 'Aucun.', 'découpe TS-45'),
    U('Point avec le client sur la démo de vendredi.', 'Je valide TS-42 en recette.', 'Il me faut le panier en recette pour valider.', 'valide TS-42 ; attend la recette'),
  ],
  sm: [
    U('Préparation du sprint planning.', 'J’anime les cérémonies et je suis les blocages.', 'Aucun.', 'suivi des blocages'),
  ],
  dev: [
    U('Sauvegarde du panier côté serveur (TS-41).', 'Je corrige le bug TS-44 sur la remise.', 'Aucun, mais le pipeline est rouge à cause de TS-44.', 'corrige TS-44 (bloque le pipeline)'),
    U('Revue de code de TS-42.', 'Je termine TS-41.', 'J’ai besoin de la table cart en recette.', 'TS-41 ; besoin table cart en recette'),
  ],
  qa: [
    U('J’ai reproduit TS-44 : la remise s’applique deux fois.', 'J’écris les tests de la remise (TS-43).', 'J’attends le correctif de TS-44 pour le retester.', 'tests TS-43 ; attend correctif TS-44'),
    U('Campagne de recette du panier.', 'Je reteste TS-42.', 'Aucun.', 'reteste TS-42'),
  ],
  dba: [
    U('J’ai relu le schéma de la base TechShop avec le Dev.', 'J’écris la requête du lot en cours et je la teste sur la base de développement.', 'J’attends la spec publiée pour connaître les règles exactes.', 'requête du lot ; attend la spec'),
    U('J’ai publié une requête dans le dépôt.', 'Je vérifie les cas limites : clients sans commande, valeurs NULL, commandes annulées.', 'Aucun.', 'cas limites SQL'),
  ],
  devops: [
    U('Le pipeline #409 est passé au rouge sur main.', 'Je le surveille et je prépare la mise en production de jeudi.', 'Rien ne part en recette tant que TS-44 n’est pas corrigé.', 'pipeline #409 rouge ; MEP jeudi'),
    U('Mise à jour des images de déploiement.', 'Je masque le mot de passe de la base dans la CI (TS-54).', 'Aucun.', 'TS-54 secrets CI'),
  ],
  admin: [
    U('J’ai traité les tickets GLPI de la veille.', 'Je purge les journaux sur SRV-DB-01 : disque à 85 %.', 'Fenêtre de maintenance à caler avec le DevOps.', 'disque SRV-DB-01 ; maintenance à caler'),
    U('Création des comptes des nouveaux arrivants.', 'Je prépare le comité sécurité avec la Cyber.', 'Aucun.', 'prépare comité sécu'),
  ],
  support: [
    U('J’ai traité 14 tickets hier, surtout des mots de passe.', 'Je m’occupe de l’imprimante du coin impression.', 'Aucun.', 'imprimante du coin impression'),
    U('J’ai escaladé un souci de VPN à l’Admin.', 'J’écris une fiche sur les comptes bloqués.', 'J’attends le retour de l’Admin sur le VPN.', 'fiche comptes bloqués ; attend Admin (VPN)'),
  ],
  cyber: [
    U('J’ai analysé les alertes SSH de la nuit.', 'Je traite le mail d’hameçonnage reçu ce matin.', 'Aucun.', 'traite le phishing du matin'),
    U('Revue des droits d’accès.', 'Je prépare le comité sécurité de jeudi.', 'J’attends l’inventaire des serveurs de l’Admin.', 'comité sécu ; attend inventaire Admin'),
  ],
}

/** Intervention du jour pour un rôle (stable pour un jour donné). */
export function updateFor(role: RoleId, day: number): DailyUpdate {
  const list = UPDATES[role]
  return list[hashString(`${role}:${day}`) % list.length]!
}

/** Phrase prononcée par un membre quand il a la parole. */
export function speech(u: DailyUpdate): string {
  return `Hier : ${u.hier} Aujourd’hui : ${u.aujourdhui} Blocage : ${u.blocage}`
}
