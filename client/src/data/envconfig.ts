// Environnements de TechShop au départ (configuration saine) et infrastructure disponible.
// Les valeurs du coffre sont internes : la console n'affiche que les chemins et descriptions.

import type { EnvState, EnvVar, Infra } from '@/logic/envconfig'

export const HOSTS = {
  dbRecette: 'db-recette.techcorp.local',
  dbPreprod: 'db-preprod.techcorp.local',
  dbProd: 'db-prod.techcorp.local',
  redisRecette: 'redis-recette.techcorp.local',
  redisPreprod: 'redis-preprod.techcorp.local',
  redisProd: 'redis-prod.techcorp.local',
  mailcatcher: 'mailcatcher.techcorp.local',
  relay: 'smtp-relay.techcorp.local',
  sandbox: 'sandbox.paydemo.test',
  pay: 'api.paydemo.test',
} as const

export function baseInfra(): Infra {
  return {
    resources: [
      { kind: 'db', host: HOSTS.dbRecette, zone: 'hors-prod', label: 'Base de recette', note: 'Données de test, remises à zéro chaque nuit.', db: { name: 'techshop_rec', user: 'techshop_rec', vault: 'db/recette-2026' } },
      { kind: 'db', host: HOSTS.dbPreprod, zone: 'hors-prod', label: 'Base de préproduction', note: 'Copie anonymisée de la production, rafraîchie chaque semaine.', db: { name: 'techshop_pp', user: 'techshop_pp', vault: 'db/preprod' } },
      { kind: 'db', host: HOSTS.dbProd, zone: 'production', label: 'Base de production', note: 'Commandes et comptes des vrais clients.', db: { name: 'techshop', user: 'techshop_app', vault: 'db/production' } },
      { kind: 'cache', host: HOSTS.redisRecette, zone: 'hors-prod', label: 'Redis de recette', note: 'Port 6379.' },
      { kind: 'cache', host: HOSTS.redisPreprod, zone: 'hors-prod', label: 'Redis de préproduction', note: 'Port 6379.' },
      { kind: 'cache', host: HOSTS.redisProd, zone: 'production', label: 'Redis de production', note: 'Port 6379, répliqué.' },
      { kind: 'mail', host: HOSTS.mailcatcher, zone: 'hors-prod', label: 'Capteur de mails', note: 'SMTP port 1025 : garde les mails dans une boîte web, n’envoie rien à l’extérieur.' },
      { kind: 'mail', host: HOSTS.relay, zone: 'production', label: 'Relais SMTP', note: 'SMTP port 587 : envoie réellement les mails aux destinataires.' },
      { kind: 'payment', host: HOSTS.sandbox, zone: 'hors-prod', label: 'Paiement — bac à sable', note: 'https://sandbox.paydemo.test · paiements simulés, clés de test.', keyPrefix: 'pk_test_' },
      { kind: 'payment', host: HOSTS.pay, zone: 'production', label: 'Paiement — réel', note: 'https://api.paydemo.test · encaisse réellement, clés live.', keyPrefix: 'pk_live_' },
    ],
    vault: [
      { path: 'db/recette-2026', description: 'Mot de passe de techshop_rec (base de recette), depuis le 06/12', value: 'R3c!x81-qa' },
      { path: 'db/recette-2024', description: 'Ancien mot de passe de techshop_rec', value: 'Rec2024!old', revoked: 'remplacé le 06/12' },
      { path: 'db/preprod', description: 'Mot de passe de techshop_pp (base de préproduction)', value: 'Pp#5521-zeta' },
      { path: 'db/production', description: 'Mot de passe de techshop_app (base de production)', value: 'Pr0d!77-omega' },
      { path: 'paiement/test', description: 'Clé d’API du bac à sable de paiement', value: 'pk_test_51Hq0aZ' },
      { path: 'paiement/live-2026', description: 'Clé d’API de paiement réelle, émise le 06/12', value: 'pk_live_9Fe2Lm' },
      { path: 'paiement/live-2025', description: 'Ancienne clé d’API de paiement réelle', value: 'pk_live_3Xa7Qc', revoked: 'révoquée par le prestataire le 06/12' },
    ],
  }
}

const v = (key: string, value: string, secret = false): EnvVar => ({ key, value, secret })

export function baseEnvs(): EnvState {
  return {
    envs: [
      {
        id: 'recette', name: 'Recette', url: 'https://recette.techshop.local', approval: false, branch: 'main', replicas: 1,
        vars: [
          v('APP_ENV', 'recette'), v('APP_DEBUG', 'true'), v('LOG_LEVEL', 'debug'),
          v('DB_HOST', HOSTS.dbRecette), v('DB_NAME', 'techshop_rec'), v('DB_USER', 'techshop_rec'), v('DB_PASSWORD', 'db/recette-2026', true),
          v('CACHE_URL', `redis://${HOSTS.redisRecette}:6379`), v('SESSION_DRIVER', 'redis'),
          v('MAIL_DSN', `smtp://${HOSTS.mailcatcher}:1025`),
          v('PAYMENT_API_URL', `https://${HOSTS.sandbox}`), v('PAYMENT_API_KEY', 'paiement/test', true),
        ],
      },
      {
        id: 'production', name: 'Production', url: 'https://www.techshop.local', approval: true, branch: 'main', replicas: 3,
        vars: [
          v('APP_ENV', 'production'), v('APP_DEBUG', 'false'), v('LOG_LEVEL', 'warning'),
          v('DB_HOST', HOSTS.dbProd), v('DB_NAME', 'techshop'), v('DB_USER', 'techshop_app'), v('DB_PASSWORD', 'db/production', true),
          v('CACHE_URL', `redis://${HOSTS.redisProd}:6379`), v('SESSION_DRIVER', 'redis'),
          v('MAIL_DSN', `smtp://${HOSTS.relay}:587`),
          v('PAYMENT_API_URL', `https://${HOSTS.pay}`), v('PAYMENT_API_KEY', 'paiement/live-2026', true),
        ],
      },
    ],
  }
}

/** Fichier `.env.example` du dépôt : les variables attendues par l'application (la forme, pas les valeurs). */
export const ENV_EXAMPLE = `# techshop-api — variables d’environnement attendues
APP_ENV=          # recette | preprod | production
APP_DEBUG=        # true | false — true affiche le détail des erreurs dans les pages
LOG_LEVEL=        # debug | info | warning | error
DB_HOST=          # serveur de base de données
DB_NAME=
DB_USER=
DB_PASSWORD=      # donnée sensible
CACHE_URL=        # redis://hôte:6379
SESSION_DRIVER=   # file (disque du conteneur) | redis
MAIL_DSN=         # smtp://hôte:port
PAYMENT_API_URL=  # https://hôte du prestataire
PAYMENT_API_KEY=  # donnée sensible`
