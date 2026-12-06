// Missions de configuration des environnements (DevOps). Une entrée = une demande (le QUOI, le
// symptôme, la règle de l'entreprise), l'état de départ et des points de contrôle sémantiques :
// plusieurs solutions passent, la correction n'est jamais montrée.

import { findEnv, type EnvMission, type EnvState } from '@/logic/envconfig'
import { HOSTS } from '../envconfig'

/** Modifie une variable dans l'état de départ d'une mission. */
function put(s: EnvState, env: string, key: string, value: string, secret = false) {
  const e = findEnv(s, env)!
  const cur = e.vars.find((x) => x.key === key)
  if (cur) Object.assign(cur, { value, secret })
  else e.vars.push({ key, value, secret })
}

export const ENV_MISSIONS: EnvMission[] = [
  {
    id: 'env-1', difficulte: 1, tuto: true,
    titre: 'La recette ne démarre plus',
    requester: 'Julie Roux', urgency: 'Haute',
    ticket: `Depuis la rotation des mots de passe de ce matin, https://recette.techshop.local répond « erreur 500 » et je ne peux plus faire ma recette.
L’équipe base de données a rangé le nouveau mot de passe dans le coffre.
Remettre la recette en service. Règle de l’entreprise : un mot de passe n’est jamais écrit en clair dans une variable.`,
    setup: (s) => put(s, 'recette', 'DB_PASSWORD', 'db/recette-2024', true),
    allowed: { recette: ['DB_PASSWORD'] },
    checks: [
      { k: 'healthy', env: 'recette' },
      { k: 'var', env: 'recette', key: 'DB_PASSWORD', secret: true },
      { k: 'untouched' },
    ],
  },
  {
    id: 'env-2', difficulte: 1, tuto: true,
    titre: 'Des erreurs détaillées s’affichent aux clients',
    requester: "Sarah N'Diaye", urgency: 'Haute',
    ticket: `Un client nous a envoyé une capture : la page d’erreur du site affichait le détail de l’exception, le chemin des fichiers sur le serveur et un morceau de requête SQL.
En plus, les journaux de la production grossissent de 4 Go par jour.
Remettre la production dans une configuration normale pour un site public, sans la casser.`,
    setup: (s) => {
      put(s, 'production', 'APP_DEBUG', 'true')
      put(s, 'production', 'LOG_LEVEL', 'debug')
    },
    allowed: { production: ['APP_DEBUG', 'LOG_LEVEL'] },
    checks: [
      { k: 'var', env: 'production', key: 'APP_DEBUG', equals: 'false' },
      { k: 'var', env: 'production', key: 'LOG_LEVEL', oneOf: ['info', 'warning', 'error'] },
      { k: 'healthy', env: 'production' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'env-3', difficulte: 1,
    titre: 'De vrais clients reçoivent les mails de la recette',
    requester: 'Claire Martin', urgency: 'Très haute',
    ticket: `Plusieurs clients ont reçu ce matin des confirmations de commande « TEST QA — ne pas tenir compte ». Elles partent de la recette.
La recette doit continuer à produire ses mails (la QA vérifie leur contenu), mais aucun ne doit sortir de l’entreprise.`,
    setup: (s) => put(s, 'recette', 'MAIL_DSN', `smtp://${HOSTS.relay}:587`),
    allowed: { recette: ['MAIL_DSN'] },
    checks: [
      { k: 'isolated', env: 'recette' },
      { k: 'healthy', env: 'recette' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'env-4', difficulte: 1,
    titre: 'N’importe quelle branche part en production',
    requester: "Sarah N'Diaye", urgency: 'Haute',
    ticket: `Audit de sécurité : un déploiement en production peut partir de n’importe quelle branche, sans qu’aucune personne ne le valide. La branche de travail d’un stagiaire a failli partir chez les clients vendredi.
La production ne doit recevoir que la branche principale, et chaque déploiement doit être validé par une personne.`,
    setup: (s) => Object.assign(findEnv(s, 'production')!, { approval: false, branch: '*' }),
    allowed: { production: ['@approval', '@branch'] },
    checks: [
      { k: 'rules', env: 'production', approval: true },
      { k: 'rules', env: 'production', branch: 'main' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'env-5', difficulte: 2,
    titre: 'La recette écrit dans la base de production',
    requester: 'Julie Roux', urgency: 'Très haute',
    ticket: `Les commandes de test passées en recette apparaissent dans l’administration de la vraie boutique !
Quelqu’un a recopié des réglages de la production dans la recette « pour tester un truc ».
La recette doit retrouver ses propres données. Les mots de passe restent au coffre.`,
    setup: (s) => {
      put(s, 'recette', 'DB_HOST', HOSTS.dbProd)
      put(s, 'recette', 'DB_NAME', 'techshop')
      put(s, 'recette', 'DB_USER', 'techshop_app')
      put(s, 'recette', 'DB_PASSWORD', 'db/production', true)
    },
    allowed: { recette: ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'] },
    checks: [
      { k: 'isolated', env: 'recette' },
      { k: 'var', env: 'recette', key: 'DB_PASSWORD', vault: 'db/recette-2026' },
      { k: 'healthy', env: 'recette' },
      { k: 'secrets', env: 'recette' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'env-6', difficulte: 2,
    titre: 'Clé de paiement exposée',
    requester: "Sarah N'Diaye", urgency: 'Très haute',
    ticket: `Pendant l’audit, la clé d’API de paiement de la production a été retrouvée en clair dans les journaux du pipeline (les variables qui ne sont pas des secrets y sont affichées).
Le prestataire de paiement l’a révoquée ce matin et en a émis une nouvelle, rangée au coffre. Depuis, la boutique ne démarre plus.
Remettre la production en service, et qu’aucune donnée sensible de la production n’apparaisse plus jamais dans les journaux.`,
    setup: (s) => {
      put(s, 'production', 'PAYMENT_API_KEY', 'pk_live_3Xa7Qc')
      put(s, 'production', 'DB_PASSWORD', 'Pr0d!77-omega')
    },
    allowed: { production: ['PAYMENT_API_KEY', 'DB_PASSWORD'] },
    checks: [
      { k: 'healthy', env: 'production' },
      { k: 'var', env: 'production', key: 'PAYMENT_API_KEY', vault: 'paiement/live-2026' },
      { k: 'var', env: 'production', key: 'DB_PASSWORD', secret: true },
      { k: 'secrets', env: 'production' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'env-7', difficulte: 2,
    titre: 'Les commandes ne sont plus encaissées',
    requester: 'Hugo Petit', urgency: 'Très haute',
    ticket: `Depuis la mise à jour d’hier soir, les commandes sont bien validées sur le site, mais l’argent n’arrive plus : le prestataire ne voit aucun paiement réel de TechShop.
Les commandes passées en recette, elles, ne doivent toujours rien encaisser.`,
    setup: (s) => {
      put(s, 'production', 'PAYMENT_API_URL', `https://${HOSTS.sandbox}`)
      put(s, 'production', 'PAYMENT_API_KEY', 'paiement/test', true)
    },
    allowed: { production: ['PAYMENT_API_URL', 'PAYMENT_API_KEY'] },
    checks: [
      { k: 'isolated', env: 'production' },
      { k: 'var', env: 'production', key: 'PAYMENT_API_KEY', vault: 'paiement/live-2026' },
      { k: 'healthy', env: 'production' },
      { k: 'isolated', env: 'recette' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'env-8', difficulte: 3,
    titre: 'Créer l’environnement de préproduction',
    requester: 'Nadia Benhamou', urgency: 'Moyenne',
    ticket: `Avant chaque mise en production, on veut une répétition générale sur un environnement aussi proche que possible de la production :
- identifiant « preprod », nom « Préproduction », adresse https://preprod.techshop.local ;
- mêmes réglages applicatifs que la production (affichage des erreurs, niveau de journaux, nombre de réplicas) ;
- sa propre base (la copie anonymisée de la production est prête) et son propre cache ;
- aucun paiement réel, aucun mail envoyé à l’extérieur ;
- mêmes règles de déploiement que la production ; secrets au coffre ;
- la recette et la production ne bougent pas.`,
    allowed: { preprod: '*' },
    checks: [
      { k: 'exists', env: 'preprod', url: 'https://preprod.techshop.local' },
      { k: 'var', env: 'preprod', key: 'APP_ENV', equals: 'preprod' },
      { k: 'var', env: 'preprod', key: 'APP_DEBUG', equals: 'false' },
      { k: 'var', env: 'preprod', key: 'LOG_LEVEL', equals: 'warning' },
      { k: 'rules', env: 'preprod', minReplicas: 3 },
      { k: 'var', env: 'preprod', key: 'DB_HOST', equals: HOSTS.dbPreprod },
      { k: 'var', env: 'preprod', key: 'CACHE_URL', equals: `redis://${HOSTS.redisPreprod}:6379` },
      { k: 'var', env: 'preprod', key: 'MAIL_DSN', equals: `smtp://${HOSTS.mailcatcher}:1025` },
      { k: 'var', env: 'preprod', key: 'PAYMENT_API_KEY', vault: 'paiement/test' },
      { k: 'isolated', env: 'preprod' },
      { k: 'rules', env: 'preprod', approval: true, branch: 'main' },
      { k: 'secrets', env: 'preprod' },
      { k: 'healthy', env: 'preprod' },
      { k: 'untouched' },
    ],
  },
  {
    id: 'env-9', difficulte: 3,
    titre: 'Black Friday : la production doit tenir la charge',
    requester: 'Nadia Benhamou', urgency: 'Haute',
    ticket: `Le marketing attend cinq fois plus de visiteurs vendredi : la production doit tourner sur au moins 6 réplicas.
Attention : lors du dernier essai à plusieurs réplicas, des clients perdaient leur panier ou étaient déconnectés en changeant de page.
Profiter de l’intervention pour vérifier que la production n’utilise que des ressources de production.`,
    setup: (s) => {
      Object.assign(findEnv(s, 'production')!, { replicas: 1 })
      put(s, 'production', 'SESSION_DRIVER', 'file')
      put(s, 'production', 'CACHE_URL', `redis://${HOSTS.redisRecette}:6379`)
    },
    allowed: { production: ['@replicas', 'SESSION_DRIVER', 'CACHE_URL'] },
    checks: [
      { k: 'rules', env: 'production', minReplicas: 6 },
      { k: 'var', env: 'production', key: 'SESSION_DRIVER', equals: 'redis' },
      { k: 'isolated', env: 'production' },
      { k: 'healthy', env: 'production' },
      { k: 'untouched' },
    ],
  },
]
