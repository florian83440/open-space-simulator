import { bank } from './build'

const { choisir, ordonner, completer, trier, trouver } = bank('admin')

export const ADMIN_TASKS = [
  // --- Tuto ---
  choisir(
    'Classer un ticket',
    'Ticket GLPI n° 1042 : « SRV-DB-01 : /var/lib/mysql dépasse 85 %, risque d’arrêt de la base de production ». Quelle urgence lui donner ?',
    ['Haute', 'Très basse', 'Basse', 'Aucune, ce n’est pas grave'],
    [0],
    { tuto: true },
  ),
  choisir(
    'Donner le bon accès',
    'Julie (QA) doit consulter les journaux de SRV-WEB-01 pour une recette. Quels droits lui donner ?',
    ['Lecture seule sur les journaux', 'Administrateur du serveur', 'Aucun accès', 'Le mot de passe root'],
    [0],
    { tuto: true },
  ),

  // --- Banque ---
  choisir(
    'Diagnostic',
    'Le site TechShop répond « Erreur 500 » et la supervision indique SRV-DB-01 disque à 100 %. Cause probable ?',
    ['La base de données ne peut plus écrire : disque plein', 'Le pare-feu bloque le site', 'Un problème de DNS', 'L’écran du serveur est éteint'],
    [0],
  ),
  completer(
    'Réseau',
    'Complète.',
    'Le site TechShop est servi en HTTPS sur le port {{443|22|3306}}. Le nom « techshop.local » est traduit en adresse IP par le service {{DNS|DHCP|SMTP}}.',
  ),
  trier(
    'Qui fait quoi ?',
    'Associe chaque service à son rôle.',
    ['Annuaire', 'Attribution d’adresses IP', 'Résolution de noms'],
    [
      ['Active Directory', 0],
      ['DHCP', 1],
      ['DNS', 2],
      ['Comptes et groupes des utilisateurs', 0],
      ['« techshop.local → 10.0.1.10 »', 2],
    ],
  ),
  ordonner(
    'Résoudre la panne disque',
    'Remets les étapes de résolution dans l’ordre.',
    [
      'Prendre en charge le ticket et prévenir les utilisateurs',
      'Identifier ce qui remplit le disque',
      'Faire une sauvegarde avant toute suppression',
      'Purger les anciens journaux binaires',
      'Vérifier que la base et le site refonctionnent',
      'Résoudre le ticket avec un suivi détaillé',
    ],
    { d: 2 },
  ),
  choisir(
    'Stratégie de sauvegarde',
    'Quelle stratégie respecte la règle « 3-2-1 » ?',
    [
      '3 copies, sur 2 supports différents, dont 1 hors site',
      '1 copie sur le même disque que la base',
      '2 copies sur le même serveur',
      'Aucune copie, le RAID suffit',
    ],
    [0],
    { d: 2 },
  ),
  ordonner(
    'Restaurer une sauvegarde',
    'Remets la procédure de restauration dans l’ordre.',
    [
      'Prévenir l’équipe et mettre le site en maintenance',
      'Arrêter le service de base de données',
      'Restaurer la dernière sauvegarde valide',
      'Redémarrer le service et contrôler les données',
      'Retirer la page de maintenance',
    ],
    { d: 2 },
  ),
  trouver(
    'Erreur de configuration',
    'Après une modification, le site ne répond plus en HTTPS. Clique sur la ligne fautive.',
    [
      'server {',
      '    listen 433 ssl;',
      '    server_name techshop.local;',
      '    ssl_certificate /etc/ssl/techshop.crt;',
      '    root /var/www/techshop;',
      '}',
    ],
    1,
    { d: 3, mono: true },
  ),
  choisir(
    'Principe du moindre privilège',
    'Un stagiaire doit déposer des fichiers dans le dossier « Marketing ». Coche ce qu’il faut faire.',
    [
      'L’ajouter au groupe ayant le droit d’écriture sur « Marketing »',
      'Donner un compte nominatif (pas un compte partagé)',
      'Prévoir une date de fin de l’accès',
      'L’ajouter au groupe « Administrateurs du domaine »',
    ],
    [0, 1, 2],
    { d: 3 },
  ),
]
