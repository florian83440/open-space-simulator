import { bank } from './build'

const { ordonner, choisir, composer, trier } = bank('qa')

export const QA_TASKS = [
  // --- Tuto ---
  ordonner(
    'Un scénario de test simple',
    'Remets les étapes du test « ajout au panier » dans l’ordre.',
    ['Ouvrir la fiche du casque audio', 'Cliquer sur « Ajouter au panier »', 'Ouvrir le panier', 'Vérifier : casque présent, quantité 1'],
    { tuto: true },
  ),
  choisir(
    'Le cas de test qui manque',
    'Code promo : cas déjà écrits ci-dessous. Lequel manque-t-il ?',
    ['Saisir un code expiré', 'Saisir PROMO10 une deuxième fois', 'Changer la couleur du bouton', 'Redémarrer l’ordinateur'],
    [0],
    {
      tuto: true,
      support: `TC-110  Code PROMO10 valide → remise de 10 %
TC-111  Code inconnu « ABC » → message « code invalide »
TC-112  Code saisi en minuscules « promo10 » → remise de 10 %`,
    },
  ),

  // --- Banque ---
  trier(
    'Gravité des anomalies',
    'Classe chaque anomalie selon sa gravité.',
    ['Bloquante', 'Majeure', 'Mineure'],
    [
      ['Impossible de payer : erreur 500 au clic sur « Payer »', 0],
      ['Le total TTC est faux avec un code promo', 1],
      ['Faute d’orthographe dans le pied de page', 2],
      ['Le panier se vide à la connexion', 1],
      ['Le site ne s’ouvre plus du tout', 0],
      ['Une icône est décalée de 2 pixels', 2],
    ],
  ),
  choisir(
    'Fiche d’anomalie',
    'Quelle fiche d’anomalie est la mieux rédigée ?',
    [
      'TS-44 : avec PROMO10 sur 2 articles à 10 € HT, total TTC attendu 21,60 €, obtenu 19,44 €. Étapes : …',
      'Le panier marche pas, à corriger vite.',
      'Bug sur le site, voir avec Karim.',
      'Problème de prix (urgent !!!)',
    ],
    [0],
  ),
  composer(
    'Scénario Gherkin',
    'Compose le scénario de test. Toutes les pièces ne servent pas.',
    ['Étant donné', 'Quand', 'Alors'],
    [
      ['un panier de 2 articles à 10 € HT', 0],
      ['j’applique le code PROMO10', 1],
      ['le total TTC affiché est 21,60 €', 2],
      ['le développeur corrige le code', null],
      ['le site est rapide', null],
    ],
    { d: 2 },
  ),
  trier(
    'Exigence ↔ cas de test',
    'Associe chaque cas de test à l’exigence qu’il vérifie.',
    ['RG-01 Panier persistant', 'RG-07 Frais de livraison', 'RG-12 Code promo'],
    [
      ['Se connecter sur un 2e navigateur et retrouver ses articles', 0],
      ['Commande de 49,90 € : 4,90 € de frais ajoutés', 1],
      ['Commande de 50 € : livraison gratuite', 1],
      ['Code expiré refusé', 2],
      ['Déconnexion puis reconnexion : panier intact', 0],
    ],
    { d: 2 },
  ),
  choisir(
    'Le cas limite',
    'RG-07 : livraison gratuite à partir de 50 € TTC. Quel montant teste le cas limite ?',
    ['50,00 €', '20,00 €', '120,00 €', '0,00 €'],
    [0],
    { d: 2 },
  ),
  ordonner(
    'Reproduire le bug',
    'Remets les étapes de reproduction de l’anomalie TS-44 dans l’ordre.',
    [
      'Vider le panier',
      'Ajouter 2 articles à 10 € HT',
      'Appliquer le code PROMO10',
      'Lire le total TTC affiché',
      'Comparer avec le total attendu (21,60 €)',
    ],
    { d: 2 },
  ),
  choisir(
    'Valider ou renvoyer ?',
    'TC-102 : étapes 1 et 2 réussies, étape 3 en échec (le total change après rechargement). Que fais-tu ?',
    [
      'Mettre le cas en échec, créer une anomalie avec les étapes et renvoyer le ticket au Dev',
      'Valider quand même, 2 étapes sur 3 c’est bien',
      'Supprimer l’étape 3 du cas de test',
      'Attendre que quelqu’un d’autre le remarque',
    ],
    [0],
    { d: 3 },
  ),
  choisir(
    'Jeu de données de test',
    'Quelles données faut-il pour tester complètement RG-07 ? Coche toutes les bonnes réponses.',
    ['Une commande à 49,99 €', 'Une commande à exactement 50,00 €', 'Une commande à 50,01 €', 'Un client nommé Marc', 'Une commande payée en espèces'],
    [0, 1, 2],
    { d: 3 },
  ),
]
