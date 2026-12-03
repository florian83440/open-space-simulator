import { bank } from './build'

const { trier, completer, choisir, composer } = bank('ba')

const MAIL_PANIER = `De : Marc Lefèvre (TechShop)
Objet : Notre boutique en ligne

Bonjour,
Nos clients nous disent qu'ils perdent leur panier quand ils passent du téléphone à l'ordinateur.
Notre stagiaire trouve aussi que le logo est un peu triste.
Il faudrait qu'un client voie le total TTC avant de payer, il y a eu des réclamations.
Je suis en congés à partir de vendredi.
Cordialement, Marc`

export const BA_TASKS = [
  // --- Tuto ---
  choisir(
    'Lire le besoin du client',
    'Coche les 2 phrases qui expriment un vrai besoin pour le site.',
    [
      'Les clients perdent leur panier en changeant d’appareil.',
      'Le stagiaire trouve le logo un peu triste.',
      'Le client doit voir le total TTC avant de payer.',
      'Marc est en congés à partir de vendredi.',
    ],
    [0, 2],
    { tuto: true, support: MAIL_PANIER },
  ),
  completer(
    'Compléter une règle de gestion',
    'Choisis le mot qui rend la règle précise et vérifiable.',
    'RG-01 : le panier d’un client connecté est enregistré {{à chaque modification|de temps en temps|quand c’est possible}}, et restauré à sa prochaine connexion.',
    { tuto: true },
  ),

  // --- Banque ---
  trier(
    'Appel d’offre TechShop V2 : périmètre',
    'Range chaque demande : fait-elle partie du projet ?',
    ['Dans le périmètre', 'Hors périmètre'],
    [
      ['Livraison en point relais au choix du client', 0],
      ['Paiement en 3 fois sans frais', 0],
      ['Refonte du site vitrine de la maison mère', 1],
      ['Suivi de commande par SMS', 0],
      ['Achat de nouveaux ordinateurs pour le service client', 1],
      ['Avis clients sur les fiches produit', 0],
    ],
    {
      support: `Appel d'offre — TechShop V2
Nous souhaitons améliorer l'expérience d'achat sur notre boutique : choix du mode de livraison
(dont le point relais), paiement fractionné, suivi de commande et avis des clients.
Le site de notre maison mère et notre parc informatique ne sont pas concernés.`,
    },
  ),
  choisir(
    'Formuler la règle du code promo',
    'Quelle formulation est la plus précise et testable ?',
    [
      'Le code PROMO10 applique 10 % de remise sur le total HT, une seule fois par commande.',
      'Le code promo doit faire une belle réduction au client.',
      'Une remise est appliquée quand le client a un code.',
      'Le code PROMO10 marche bien et rapidement.',
    ],
    [0],
  ),
  completer(
    'Règle de livraison',
    'Complète la règle de gestion.',
    'RG-07 : la livraison est {{gratuite|payante|facultative}} à partir de 50 € TTC d’achat ; en dessous, des frais de {{4,90 €|0 €|50 €}} sont ajoutés au total.',
  ),
  composer(
    'Critère d’acceptation — panier',
    'Compose le critère « Étant donné… quand… alors… ». Toutes les pièces ne servent pas.',
    ['Étant donné', 'Quand', 'Alors'],
    [
      ['un client connecté avec 2 articles dans son panier', 0],
      ['il se connecte depuis un autre appareil', 1],
      ['il retrouve ses 2 articles dans le panier', 2],
      ['le site est joli', null],
      ['le développeur est content', null],
    ],
    { d: 2 },
  ),
  choisir(
    'Critère manquant',
    'Spec « Code promo » : quel critère d’acceptation manque-t-il ?',
    [
      'Un code expiré est refusé avec un message clair.',
      'Le bouton est de couleur verte.',
      'Le développeur utilise JavaScript.',
      'La page se charge.',
    ],
    [0],
    {
      d: 2,
      support: `SPEC — Code promo
CA1 : un code valide applique la remise affichée.
CA2 : un code inconnu est refusé.
CA3 : la remise apparaît sur le récapitulatif de commande.`,
    },
  ),
  trier(
    'Cahier des charges : rubriques',
    'Range chaque exigence dans la bonne rubrique.',
    ['Fonctionnelle', 'Non fonctionnelle', 'Contrainte'],
    [
      ['Le client peut annuler une commande non expédiée', 0],
      ['Les pages s’affichent en moins de 2 secondes', 1],
      ['Le site doit être hébergé en France (RGPD)', 2],
      ['Le client peut télécharger sa facture', 0],
      ['Le site reste disponible 99,5 % du temps', 1],
      ['Livraison du projet avant le 31 mars', 2],
    ],
    { d: 2 },
  ),
  choisir(
    'Demande floue',
    'Le client écrit : « Il faudrait que le site soit plus rapide. » Quelle question lui poser en atelier ?',
    [
      'Quelles pages sont lentes, et quel temps d’affichage serait acceptable ?',
      'Voulez-vous un site plus rapide ?',
      'Pouvez-vous acheter un serveur plus puissant ?',
      'Est-ce que la lenteur vous dérange ?',
    ],
    [0],
    { d: 3 },
  ),
  trier(
    'Exigences testables',
    'Une exigence est-elle vérifiable telle quelle par la QA ?',
    ['Testable', 'Non testable'],
    [
      ['Le mot de passe contient au moins 12 caractères', 0],
      ['Le site doit être intuitif', 1],
      ['Un panier abandonné est conservé 30 jours', 0],
      ['Les clients doivent adorer la nouvelle page', 1],
      ['Le stock affiché est mis à jour toutes les 5 minutes', 0],
      ['Le paiement doit être super sécurisé', 1],
    ],
    { d: 3 },
  ),
  composer(
    'Critère d’acceptation — stock',
    'Compose le critère d’acceptation de la règle « article indisponible ».',
    ['Étant donné', 'Quand', 'Alors'],
    [
      ['un article du panier passé en rupture de stock', 0],
      ['le client ouvre son panier', 1],
      ['l’article est grisé et ne peut pas être commandé', 2],
      ['l’article est supprimé de la base de données', null],
      ['le client appelle le service client', null],
      ['le prix baisse de 10 %', null],
    ],
    { d: 3 },
  ),
]
