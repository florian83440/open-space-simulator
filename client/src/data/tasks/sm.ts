import { bank } from './build'

const { choisir, ordonner, trier, completer } = bank('sm')

export const SM_TASKS = [
  // --- Tuto ---
  choisir(
    'Placer le daily',
    'Quel créneau convient le mieux au daily stand-up de l’équipe ?',
    ['Tous les jours, 9 h 30 – 9 h 45', 'Le lundi, 14 h – 16 h', 'Tous les jours, 12 h 30 – 13 h 30', 'Le vendredi, 17 h – 17 h 15'],
    [0],
    { tuto: true },
  ),
  choisir(
    'Repérer un blocage',
    'Pendant le daily, quelle phrase signale un blocage à lever ?',
    [
      'Karim : « J’attends depuis hier l’accès à la base de test, je ne peux pas avancer. »',
      'Julie : « J’ai fini les tests du panier, je passe au suivi de commande. »',
      'Léa : « Je termine la spec du code promo ce matin. »',
      'Hugo : « J’ai priorisé le backlog hier soir. »',
    ],
    [0],
    { tuto: true },
  ),

  // --- Banque ---
  ordonner(
    'Le cycle du sprint',
    'Remets les cérémonies du sprint dans l’ordre où elles ont lieu.',
    ['Sprint planning', 'Daily stand-up (chaque jour)', 'Revue de sprint', 'Rétrospective'],
    { ends: ['Début du sprint', 'Fin du sprint'] },
  ),
  trier(
    'Rétrospective',
    'Range les remarques de l’équipe dans le bon tableau.',
    ['Ce qui a marché', 'À améliorer', 'Actions'],
    [
      ['Les daily ont duré moins de 15 minutes', 0],
      ['Les tickets arrivaient trop gros en début de sprint', 1],
      ['Découper les stories à 5 points maximum', 2],
      ['Bonne entraide entre Dev et QA', 0],
      ['La recette a commencé trop tard', 1],
      ['La QA teste chaque ticket dès qu’il passe en revue', 2],
    ],
  ),
  trier(
    'Remettre le board à jour',
    'Place chaque ticket dans la bonne colonne d’après ce que dit l’équipe.',
    ['À faire', 'En cours', 'Terminé'],
    [
      ['TS-41 — « Je code la sauvegarde du panier depuis ce matin »', 1],
      ['TS-39 — « Testé et validé par la QA hier »', 2],
      ['TS-45 — « Personne ne l’a encore pris »', 0],
      ['TS-43 — « J’écris les tests en ce moment »', 1],
      ['TS-40 — « Mis en production lundi »', 2],
    ],
  ),
  choisir(
    'Lever un blocage',
    'Karim n’a pas l’accès à la base de test depuis hier. Quelle est la meilleure action ?',
    [
      'Ouvrir tout de suite une demande à l’Admin (GLPI) et vérifier qu’elle est prise en charge',
      'Attendre la rétrospective pour en parler',
      'Demander à Karim de travailler sur un autre projet',
      'Donner à Karim le mot de passe administrateur d’un collègue',
    ],
    [0],
    { d: 2 },
  ),
  completer(
    'Calculer la vélocité',
    'Complète à partir des derniers sprints.',
    'Sprint 9 : 18 points, sprint 10 : 22 points, sprint 11 : 20 points. La vélocité moyenne est de {{20|60|22}} points : au sprint planning, l’équipe s’engage sur {{environ 20 points|40 points|tout le backlog}}.',
    { d: 2 },
  ),
  trier(
    'À quoi sert chaque réunion ?',
    'Associe chaque objectif à sa cérémonie.',
    ['Daily', 'Sprint planning', 'Revue', 'Rétrospective'],
    [
      ['Se synchroniser et signaler les blocages', 0],
      ['Choisir les tickets du sprint', 1],
      ['Montrer le travail terminé au client', 2],
      ['Améliorer la façon de travailler', 3],
    ],
    { d: 2 },
  ),
  choisir(
    'Inviter à la revue de sprint',
    'Qui faut-il inviter à la revue de sprint ? Coche toutes les bonnes réponses.',
    ['Le client (Marc Lefèvre)', 'Le Product Owner', 'Les développeurs et la QA', 'Le fournisseur de café', 'Le hacker qui attaque le site'],
    [0, 1, 2],
    { d: 2 },
  ),
  choisir(
    'Planning poker',
    'Estimation de TS-46 : votes 3, 5, 5 et 13. Que fais-tu ?',
    [
      'Faire expliquer les votes extrêmes (3 et 13), puis revoter',
      'Garder 5, la majorité gagne',
      'Faire la moyenne : 6,5',
      'Prendre 13 pour être tranquille',
    ],
    [0],
    { d: 3 },
  ),
  choisir(
    'Charge de l’équipe',
    'Julie a 4 tickets « En revue » en attente de tests et la fin du sprint approche. Que fais-tu ?',
    [
      'Limiter les nouveaux tickets en cours et proposer aux devs d’aider aux tests',
      'Demander aux devs de commencer encore plus de tickets',
      'Déplacer les tickets dans « Terminé » sans les tester',
      'Annuler le sprint',
    ],
    [0],
    { d: 3 },
  ),
]
