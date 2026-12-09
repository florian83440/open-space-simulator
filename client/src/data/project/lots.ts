import type { LotDef } from '@/logic/project'

// Projet du lobby : l'API PHP de la boutique TechShop, découpée en lots.
// Chaque lot part d'un mail du client (règles + bruit + hors périmètre), devient une spec (BA),
// une story prête (PO), une fonction PHP écrite à la main (Dev), une recette (QA) et une mise en
// production (DevOps). Les lots s'appuient les uns sur les autres (TS-63 réutilise TS-44 et TS-61).
//
// `reference`, `mutants` et `acceptance` sont internes : jamais montrés aux joueurs.
// - reference : solution du lot (sert à vérifier la cohérence des tests de la QA) ;
// - mutants   : versions fautives réalistes ; une bonne recette doit les faire échouer ;
// - acceptance: tests du client, joués sur le code mis en production.
// Chaque lot est confié à une équipe (`team`) : Courrier Sud (a) fait TS-44, TS-62, TS-64 ; Vol de
// Nuit (b) fait TS-61, TS-63, TS-65. TS-63 réutilise le code de TS-44 : les équipes se coordonnent.
// Les premiers lots arrivent avec un squelette commité ; à partir de TS-64 / TS-65 (`scaffold: false`), le Dev
// crée lui-même le fichier d'après le contrat de la story. Les évolutions (`evolves`, TS-66 à TS-69) modifient
// le code d'un lot livré.
// Ajouter un lot = ajouter une entrée ici (le test `project.test.ts` vérifie sa cohérence en PHP).

export const LOTS: readonly LotDef[] = [
  {
    id: 'remise', key: 'TS-44', titre: 'Code promo appliqué deux fois', epic: 'Panier', valeur: 3, complexite: 3,
    team: 'a',
    depends: [],
    preDone: true,
    mail: {
      subject: 'Total faux avec le code PROMO10',
      sentences: [
        { text: 'Depuis vendredi, des clients se plaignent d’un total faux quand ils utilisent le code promo.', kind: 'contexte' },
        { text: 'Le code PROMO10 donne 10 % de remise sur le montant hors taxes des articles.', kind: 'regle', rule: 'r1' },
        { text: 'La remise ne doit être appliquée qu’une seule fois.', kind: 'regle', rule: 'r2' },
        { text: 'La TVA de 20 % s’applique après la remise, et le total est arrondi au centime.', kind: 'regle', rule: 'r3' },
        { text: 'Un code inconnu ne change rien au total.', kind: 'regle', rule: 'r4' },
        { text: 'Le service marketing prépare d’autres codes pour Noël.', kind: 'hors' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'Le code PROMO10 retire 10 % du montant HT des articles.', q: 'ok' },
          { text: 'Le code PROMO10 donne une réduction intéressante.', q: 'vague' },
          { text: 'Le code PROMO10 retire 10 € du montant HT des articles.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 10, qte: 2 }], 'PROMO10'], label: '2 articles à 10,00 € HT avec le code PROMO10', attendu: 21.6 },
      },
      {
        id: 'r2',
        choices: [
          { text: 'La remise est appliquée une seule fois au montant HT, quel que soit le nombre de recalculs.', q: 'ok' },
          { text: 'La remise doit bien fonctionner.', q: 'vague' },
          { text: 'La remise est appliquée sur chaque article puis à nouveau sur le total.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 15, qte: 3 }, { prix: 5, qte: 2 }], 'PROMO10'], label: '3 articles à 15,00 € HT + 2 à 5,00 € HT avec PROMO10', attendu: 59.4 },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Total TTC = montant HT après remise × 1,20, arrondi au centime.', q: 'ok' },
          { text: 'Le total TTC tient compte de la TVA.', q: 'vague' },
          { text: 'Total TTC = (montant HT × 1,20) − 10 %, sans arrondi.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 9.99, qte: 1 }], ''], label: '1 article à 9,99 € HT, sans code', attendu: 11.99 },
      },
      {
        id: 'r4',
        choices: [
          { text: 'Un code différent de PROMO10 est ignoré : le total est calculé sans remise.', q: 'ok' },
          { text: 'Les mauvais codes sont gérés.', q: 'vague' },
          { text: 'Un code inconnu bloque la commande avec un message d’erreur.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 10, qte: 2 }], 'NOEL'], label: '2 articles à 10,00 € HT avec le code NOEL', attendu: 24 },
      },
    ],
    story: {
      roles: ['client qui utilise un code promo', 'développeur du panier', 'directeur marketing'],
      actions: ['payer le bon montant avec ma remise', 'voir plus de codes promo', 'changer la couleur du bouton'],
      benefices: ['ne pas être facturé d’un mauvais total', 'que le code soit plus court', 'gagner des points de fidélité'],
    },
    code: {
      file: 'src/Panier.php', fn: 'totalAvecCode', returns: 'float',
      params: [
        { name: 'lignes', type: 'lignes', label: 'Lignes du panier' },
        { name: 'code', type: 'string', label: 'Code promo' },
      ],
      doc: 'Total TTC du panier après application éventuelle du code promo.',
    },
    reference: `const TVA = 0.2;

function sousTotal(array $lignes): float
{
    $total = 0;
    foreach ($lignes as $ligne) {
        $total += $ligne['prix'] * $ligne['qte'];
    }
    return $total;
}

function appliquerRemise(array $panier, string $code): array
{
    if ($code === 'PROMO10') {
        $panier['remise'] = 0.1;
    }
    return $panier;
}

function totalTtc(array $panier): float
{
    $ht = sousTotal($panier['lignes']) * (1 - ($panier['remise'] ?? 0));
    return round($ht * (1 + TVA), 2);
}

function totalAvecCode(array $lignes, string $code): float
{
    return totalTtc(appliquerRemise(['lignes' => $lignes], $code));
}`,
    mutants: [
      // Le bug d'origine : la remise modifie les prix ET reste mémorisée → appliquée deux fois.
      `const TVA = 0.2;
function sousTotal(array $lignes): float { $t = 0; foreach ($lignes as $l) { $t += $l['prix'] * $l['qte']; } return $t; }
function appliquerRemise(array $panier, string $code): array {
    if ($code === 'PROMO10') { $panier['remise'] = 0.1; foreach ($panier['lignes'] as $i => $l) { $panier['lignes'][$i]['prix'] = $l['prix'] * 0.9; } }
    return $panier;
}
function totalTtc(array $panier): float { $ht = sousTotal($panier['lignes']) * (1 - ($panier['remise'] ?? 0)); return round($ht * 1.2, 2); }
function totalAvecCode(array $lignes, string $code): float { return totalTtc(appliquerRemise(['lignes' => $lignes], $code)); }`,
      // Pas d'arrondi au centime.
      `function totalAvecCode(array $lignes, string $code): float {
    $ht = 0; foreach ($lignes as $l) { $ht += $l['prix'] * $l['qte']; }
    if ($code === 'PROMO10') { $ht *= 0.9; }
    return $ht * 1.2;
}`,
      // Remise de 10 € au lieu de 10 %.
      `function totalAvecCode(array $lignes, string $code): float {
    $ht = 0; foreach ($lignes as $l) { $ht += $l['prix'] * $l['qte']; }
    if ($code === 'PROMO10') { $ht -= 10; }
    return round($ht * 1.2, 2);
}`,
      // Remise seulement sur le premier article.
      `function totalAvecCode(array $lignes, string $code): float {
    $ht = 0; foreach ($lignes as $i => $l) { $p = ($code === 'PROMO10' && $i === 0) ? $l['prix'] * 0.9 : $l['prix']; $ht += $p * $l['qte']; }
    return round($ht * 1.2, 2);
}`,
    ],
    sql: {
      "besoin": "Liste des codes promo actifs, triés par code (le panier ne doit accepter que ceux-là).",
      "usage": "l’écran du panier. Il charge cette liste pour savoir quels codes accepter ; la fonction du Dev (totalAvecCode) calcule ensuite le total avec le code choisi. Sans la liste, le panier ne sait pas quels codes sont valables.",
      "colonnes": [
        "code",
        "taux"
      ],
      "ordered": true,
      "reference": "SELECT code, taux FROM code_promo WHERE actif = 1 ORDER BY code",
      "mutants": [
        "SELECT code, taux FROM code_promo ORDER BY code",
        "SELECT code, taux FROM code_promo WHERE actif = 1"
      ]
    },
    acceptance: [
      { args: [[{ prix: 10, qte: 2 }], ''], expected: 24 },
      { args: [[{ prix: 10, qte: 2 }], 'PROMO10'], expected: 21.6 },
      { args: [[{ prix: 15, qte: 3 }, { prix: 5, qte: 2 }], 'PROMO10'], expected: 59.4 },
      { args: [[{ prix: 9.99, qte: 1 }], ''], expected: 11.99 },
      { args: [[{ prix: 10, qte: 2 }], 'NOEL'], expected: 24 },
    ],
  },

  {
    id: 'livraison', key: 'TS-61', titre: 'Frais de livraison', epic: 'Panier', valeur: 3, complexite: 2,
    team: 'b', startAt: 'pret',
    depends: [],
    mail: {
      subject: 'Frais de livraison sur la boutique',
      sentences: [
        { text: 'Beaucoup de clients abandonnent leur panier quand ils découvrent les frais de livraison.', kind: 'contexte' },
        { text: 'La livraison doit être offerte à partir de 50 € d’achat TTC.', kind: 'regle', rule: 'r1' },
        { text: 'En dessous, on facture un forfait de 4,90 €.', kind: 'regle', rule: 'r2' },
        { text: 'Bien sûr, un panier vide ne doit rien coûter.', kind: 'regle', rule: 'r3' },
        { text: 'Plus tard, on aimerait proposer une livraison express en 24 h.', kind: 'hors' },
        { text: 'Nos concurrents affichent tous « livraison gratuite » en gros sur leur page d’accueil.', kind: 'contexte' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'Si le total TTC est supérieur ou égal à 50,00 €, les frais de livraison sont de 0 €.', q: 'ok' },
          { text: 'La livraison est offerte pour les grosses commandes.', q: 'vague' },
          { text: 'Si le total TTC est strictement supérieur à 50,00 €, les frais de livraison sont de 0 €.', q: 'faux' },
        ],
        exemple: { args: [50], label: 'Total TTC de 50,00 €', attendu: 0 },
      },
      {
        id: 'r2',
        choices: [
          { text: 'Si le total TTC est compris entre 0 € (exclu) et 50,00 € (exclu), les frais sont de 4,90 €.', q: 'ok' },
          { text: 'Sinon, des frais de livraison s’appliquent.', q: 'vague' },
          { text: 'Si le total TTC est inférieur à 50,00 €, les frais sont de 4,90 € par article.', q: 'faux' },
        ],
        exemple: { args: [49.99], label: 'Total TTC de 49,99 €', attendu: 4.9 },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Si le total TTC est de 0 € (panier vide), les frais de livraison sont de 0 €.', q: 'ok' },
          { text: 'Les paniers vides sont pris en compte.', q: 'vague' },
          { text: 'Un panier vide est facturé du forfait de 4,90 €.', q: 'faux' },
        ],
        exemple: { args: [0], label: 'Total TTC de 0,00 €', attendu: 0 },
      },
    ],
    story: {
      roles: ['client de la boutique', 'administrateur du serveur', 'développeur'],
      actions: ['connaître mes frais de livraison avant de payer', 'voir une page d’accueil plus colorée', 'recevoir ma commande en 24 h'],
      benefices: ['ne pas avoir de mauvaise surprise au paiement', 'que le code soit mieux rangé', 'réduire la charge du serveur'],
    },
    code: {
      file: 'src/Livraison.php', fn: 'fraisDePort', returns: 'float',
      params: [{ name: 'totalTtc', type: 'float', label: 'Total TTC (€)' }],
      doc: 'Frais de livraison (€) pour un panier dont le total TTC est donné.',
    },
    reference: `function fraisDePort(float $totalTtc): float
{
    if ($totalTtc <= 0 || $totalTtc >= 50) {
        return 0.0;
    }
    return 4.90;
}`,
    mutants: [
      `function fraisDePort(float $totalTtc): float { if ($totalTtc <= 0 || $totalTtc > 50) { return 0.0; } return 4.90; }`,
      `function fraisDePort(float $totalTtc): float { if ($totalTtc >= 50) { return 0.0; } return 4.90; }`,
      `function fraisDePort(float $totalTtc): float { if ($totalTtc <= 0 || $totalTtc >= 50) { return 0.0; } return 5.0; }`,
      `function fraisDePort(float $totalTtc): float { if ($totalTtc <= 0 || $totalTtc >= 60) { return 0.0; } return 4.90; }`,
    ],
    sql: {
      "besoin": "Commandes validées (pas encore livrées) dont le montant HT est strictement inférieur à 50 € : elles paieront les frais de port. Du plus petit montant au plus grand.",
      "usage": "le service logistique. Chaque matin, il prépare les expéditions de ces commandes et facture le port ; la fonction du Dev (fraisDePort) en donne le montant. Sans la liste, personne ne sait quelles commandes paient le port.",
      "colonnes": [
        "id",
        "montant_ht"
      ],
      "ordered": true,
      "reference": "SELECT c.id, ROUND(SUM(l.qte * l.prix_ht), 2) AS montant_ht FROM commande c JOIN ligne_commande l ON l.commande_id = c.id WHERE c.statut = 'validee' GROUP BY c.id HAVING SUM(l.qte * l.prix_ht) < 50 ORDER BY montant_ht, c.id",
      "mutants": [
        "SELECT c.id, ROUND(SUM(l.qte * l.prix_ht), 2) AS montant_ht FROM commande c JOIN ligne_commande l ON l.commande_id = c.id WHERE c.statut = 'validee' GROUP BY c.id HAVING SUM(l.qte * l.prix_ht) <= 50 ORDER BY montant_ht, c.id",
        "SELECT c.id, ROUND(SUM(l.qte * l.prix_ht), 2) AS montant_ht FROM commande c JOIN ligne_commande l ON l.commande_id = c.id GROUP BY c.id HAVING SUM(l.qte * l.prix_ht) < 50 ORDER BY montant_ht, c.id",
        "SELECT c.id, ROUND(SUM(l.qte * l.prix_ht), 2) AS montant_ht FROM commande c JOIN ligne_commande l ON l.commande_id = c.id WHERE c.statut <> 'annulee' GROUP BY c.id HAVING SUM(l.qte * l.prix_ht) < 50 ORDER BY montant_ht, c.id"
      ]
    },
    acceptance: [
      { args: [0], expected: 0 },
      { args: [12.5], expected: 4.9 },
      { args: [49.99], expected: 4.9 },
      { args: [50], expected: 0 },
      { args: [55], expected: 0 },
    ],
  },

  {
    id: 'codepostal', key: 'TS-62', titre: 'Contrôle du code postal', epic: 'Commande', valeur: 2, complexite: 3,
    team: 'a', startAt: 'spec',
    depends: [],
    mail: {
      subject: 'Colis retournés : codes postaux faux',
      sentences: [
        { text: 'Des colis nous reviennent parce que le code postal saisi par le client est faux.', kind: 'contexte' },
        { text: 'Un code postal valide contient exactement 5 chiffres, rien d’autre.', kind: 'regle', rule: 'r1' },
        { text: 'Les espaces saisis avant ou après le code doivent être ignorés.', kind: 'regle', rule: 'r2' },
        { text: 'Nous ne livrons pas encore l’outre-mer : les codes qui commencent par 97 ou 98 sont refusés.', kind: 'regle', rule: 'r3' },
        { text: 'Un code qui commence par 00 n’existe pas et doit être refusé.', kind: 'regle', rule: 'r4' },
        { text: 'À terme, on voudrait remplir la ville automatiquement à partir du code postal.', kind: 'hors' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'Le code postal est composé d’exactement 5 caractères, tous des chiffres de 0 à 9.', q: 'ok' },
          { text: 'Le code postal doit avoir un format correct.', q: 'vague' },
          { text: 'Le code postal contient 4 ou 5 chiffres.', q: 'faux' },
        ],
        exemple: { args: ['7501'], label: 'Saisie « 7501 »', attendu: false },
      },
      {
        id: 'r2',
        choices: [
          { text: 'Les espaces en début et en fin de saisie sont retirés avant le contrôle.', q: 'ok' },
          { text: 'Les espaces ne doivent pas poser problème.', q: 'vague' },
          { text: 'Une saisie qui contient un espace est refusée.', q: 'faux' },
        ],
        exemple: { args: [' 69003 '], label: 'Saisie « 69003 » entourée d’espaces', attendu: true },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Un code postal qui commence par 97 ou par 98 est refusé.', q: 'ok' },
          { text: 'Certains départements ne sont pas livrés.', q: 'vague' },
          { text: 'Un code postal qui commence par 97 est refusé.', q: 'faux' },
        ],
        exemple: { args: ['98800'], label: 'Saisie « 98800 »', attendu: false },
      },
      {
        id: 'r4',
        choices: [
          { text: 'Un code postal qui commence par 00 est refusé.', q: 'ok' },
          { text: 'Les codes impossibles sont refusés.', q: 'vague' },
          { text: 'Seul le code 00000 est refusé.', q: 'faux' },
        ],
        exemple: { args: ['00150'], label: 'Saisie « 00150 »', attendu: false },
      },
    ],
    story: {
      roles: ['client qui saisit son adresse', 'livreur', 'administrateur réseau'],
      actions: ['être averti si mon code postal est faux', 'choisir l’heure de livraison', 'remplir la ville automatiquement'],
      benefices: ['recevoir mon colis sans retour à l’expéditeur', 'aller plus vite au paiement', 'sécuriser le serveur'],
    },
    code: {
      file: 'src/Adresse.php', fn: 'codePostalValide', returns: 'bool',
      params: [{ name: 'cp', type: 'string', label: 'Code postal saisi' }],
      doc: 'Indique si le code postal saisi est accepté pour la livraison.',
    },
    reference: `function codePostalValide(string $cp): bool
{
    $cp = trim($cp);
    if (!preg_match('/^[0-9]{5}$/', $cp)) {
        return false;
    }
    $debut = substr($cp, 0, 2);
    return $debut !== '00' && $debut !== '97' && $debut !== '98';
}`,
    mutants: [
      `function codePostalValide(string $cp): bool { if (!preg_match('/^[0-9]{5}$/', $cp)) { return false; } $d = substr($cp, 0, 2); return $d !== '00' && $d !== '97' && $d !== '98'; }`,
      `function codePostalValide(string $cp): bool { $cp = trim($cp); if (!preg_match('/^[0-9]{4,5}$/', $cp)) { return false; } $d = substr($cp, 0, 2); return $d !== '00' && $d !== '97' && $d !== '98'; }`,
      `function codePostalValide(string $cp): bool { $cp = trim($cp); if (!preg_match('/^[0-9]{5}$/', $cp)) { return false; } $d = substr($cp, 0, 2); return $d !== '00' && $d !== '97'; }`,
      `function codePostalValide(string $cp): bool { $cp = trim($cp); if (!preg_match('/^[0-9]{5}$/', $cp)) { return false; } return $cp !== '00000' && substr($cp, 0, 2) !== '97' && substr($cp, 0, 2) !== '98'; }`,
      `function codePostalValide(string $cp): bool { $cp = trim($cp); if (strlen($cp) !== 5) { return false; } $d = substr($cp, 0, 2); return $d !== '00' && $d !== '97' && $d !== '98'; }`,
    ],
    sql: {
      "besoin": "Clients dont le code postal est absent ou invalide (un code postal valide fait exactement 5 chiffres), triés par id : le service client va les recontacter.",
      "usage": "le service client. Il rappelle ces clients avant que leurs colis reviennent. La fonction du Dev (codePostalValide) bloque les nouvelles saisies ; ta requête retrouve les anciennes, déjà en base.",
      "colonnes": [
        "id",
        "nom"
      ],
      "ordered": true,
      "reference": "SELECT id, nom FROM client WHERE code_postal IS NULL OR length(code_postal) <> 5 OR code_postal GLOB '*[^0-9]*' ORDER BY id",
      "mutants": [
        "SELECT id, nom FROM client WHERE code_postal IS NULL OR length(code_postal) <> 5 ORDER BY id",
        "SELECT id, nom FROM client WHERE code_postal IS NULL ORDER BY id"
      ]
    },
    acceptance: [
      { args: ['75011'], expected: true },
      { args: [' 33000 '], expected: true },
      { args: ['7501'], expected: false },
      { args: ['750111'], expected: false },
      { args: ['75O11'], expected: false },
      { args: ['97400'], expected: false },
      { args: ['98800'], expected: false },
      { args: ['00150'], expected: false },
    ],
  },

  {
    id: 'commande', key: 'TS-63', titre: 'Montant final de la commande', epic: 'Commande', valeur: 5, complexite: 3,
    team: 'b', startAt: 'spec',
    depends: ['remise', 'livraison'],
    mail: {
      subject: 'Récapitulatif de commande : un seul montant',
      sentences: [
        { text: 'Sur la page de paiement, nos clients ne comprennent pas quel montant ils vont payer.', kind: 'contexte' },
        { text: 'Le montant final est le total TTC des articles, code promo compris, auquel on ajoute les frais de livraison.', kind: 'regle', rule: 'r1' },
        { text: 'La remise du code promo ne s’applique jamais sur la livraison.', kind: 'regle', rule: 'r2' },
        { text: 'Les frais de livraison se calculent sur le total TTC après remise.', kind: 'regle', rule: 'r3' },
        { text: 'Le montant final est arrondi au centime.', kind: 'regle', rule: 'r4' },
        { text: 'On réfléchit à un paiement en plusieurs fois, mais pas pour cette version.', kind: 'hors' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'Montant final = total TTC des articles (avec le code promo) + frais de livraison.', q: 'ok' },
          { text: 'Le montant final regroupe tout ce que paie le client.', q: 'vague' },
          { text: 'Montant final = total HT des articles + frais de livraison.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 20, qte: 2 }], ''], label: '2 articles à 20,00 € HT, sans code', attendu: 52.9 },
      },
      {
        id: 'r2',
        choices: [
          { text: 'Le code promo réduit uniquement le prix des articles, jamais les frais de livraison.', q: 'ok' },
          { text: 'La remise s’applique comme il faut.', q: 'vague' },
          { text: 'Le code promo réduit aussi les frais de livraison de 10 %.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 20, qte: 2 }], 'PROMO10'], label: '2 articles à 20,00 € HT avec PROMO10', attendu: 48.1 },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Les frais de livraison sont calculés à partir du total TTC des articles une fois la remise appliquée.', q: 'ok' },
          { text: 'Les frais de livraison dépendent du panier.', q: 'vague' },
          { text: 'Les frais de livraison sont calculés à partir du total TTC avant remise.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 21, qte: 2 }], 'PROMO10'], label: '2 articles à 21,00 € HT avec PROMO10', attendu: 50.26 },
      },
      {
        id: 'r4',
        choices: [
          { text: 'Le montant final est arrondi au centime le plus proche.', q: 'ok' },
          { text: 'Le montant final est un prix propre.', q: 'vague' },
          { text: 'Le montant final est arrondi à l’euro supérieur.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 9.99, qte: 1 }], ''], label: '1 article à 9,99 € HT, sans code', attendu: 16.89 },
      },
    ],
    story: {
      roles: ['client sur la page de paiement', 'comptable de TechShop', 'testeur'],
      actions: ['voir un seul montant final à payer', 'payer en plusieurs fois', 'exporter mes factures'],
      benefices: ['savoir exactement ce que je vais payer', 'faire plaisir au marketing', 'que les tests passent'],
    },
    code: {
      file: 'src/Commande.php', fn: 'totalCommande', returns: 'float',
      params: [
        { name: 'lignes', type: 'lignes', label: 'Lignes du panier' },
        { name: 'code', type: 'string', label: 'Code promo' },
      ],
      doc: 'Montant final à payer (articles TTC avec remise + livraison).',
    },
    reference: `function totalCommande(array $lignes, string $code): float
{
    $articles = totalAvecCode($lignes, $code);
    return round($articles + fraisDePort($articles), 2);
}`,
    mutants: [
      `function totalCommande(array $lignes, string $code): float { $sans = totalAvecCode($lignes, ''); $articles = totalAvecCode($lignes, $code); return round($articles + fraisDePort($sans), 2); }`,
      `function totalCommande(array $lignes, string $code): float { $a = totalAvecCode($lignes, ''); $t = $a + fraisDePort($a); return round($code === 'PROMO10' ? $t * 0.9 : $t, 2); }`,
      `function totalCommande(array $lignes, string $code): float { return totalAvecCode($lignes, $code); }`,
      `function totalCommande(array $lignes, string $code): float { $a = totalAvecCode($lignes, $code); return ceil($a + fraisDePort($a)); }`,
    ],
    sql: {
      "besoin": "Montant HT de chaque commande non annulée (somme quantité × prix des lignes), triées par id.",
      "usage": "la page « Mes commandes » et la comptabilité, qui affichent ce montant. La fonction du Dev (totalCommande) calcule ce que le client paie au moment de commander ; ta requête relit ce qui est en base.",
      "colonnes": [
        "id",
        "montant_ht"
      ],
      "ordered": true,
      "reference": "SELECT c.id, ROUND(SUM(l.qte * l.prix_ht), 2) AS montant_ht FROM commande c JOIN ligne_commande l ON l.commande_id = c.id WHERE c.statut <> 'annulee' GROUP BY c.id ORDER BY c.id",
      "mutants": [
        "SELECT c.id, ROUND(SUM(l.qte * l.prix_ht), 2) AS montant_ht FROM commande c JOIN ligne_commande l ON l.commande_id = c.id GROUP BY c.id ORDER BY c.id",
        "SELECT c.id, ROUND(SUM(l.qte * l.prix_ht), 2) AS montant_ht FROM commande c JOIN ligne_commande l ON l.commande_id = c.id WHERE c.statut = 'validee' GROUP BY c.id ORDER BY c.id"
      ]
    },
    acceptance: [
      { args: [[{ prix: 20, qte: 2 }], ''], expected: 52.9 },
      { args: [[{ prix: 20, qte: 2 }], 'PROMO10'], expected: 48.1 },
      { args: [[{ prix: 21, qte: 2 }], 'PROMO10'], expected: 50.26 },
      { args: [[{ prix: 25, qte: 2 }], ''], expected: 60 },
      { args: [[{ prix: 10, qte: 1 }], 'NOEL'], expected: 16.9 },
      { args: [[{ prix: 9.99, qte: 1 }], ''], expected: 16.89 },
    ],
  },

  {
    id: 'fidelite', key: 'TS-64', titre: 'Points de fidélité', epic: 'Compte client', valeur: 4, complexite: 2,
    team: 'a', scaffold: false,
    depends: [],
    mail: {
      subject: 'Lancement du programme de fidélité',
      sentences: [
        { text: 'Nous lançons un programme de fidélité pour faire revenir nos clients.', kind: 'contexte' },
        { text: 'Le client gagne 1 point par tranche complète de 10 € TTC dépensés.', kind: 'regle', rule: 'r1' },
        { text: 'Les membres Premium gagnent deux fois plus de points.', kind: 'regle', rule: 'r2' },
        { text: 'Un remboursement (montant négatif) ne fait ni gagner ni perdre de points.', kind: 'regle', rule: 'r3' },
        { text: 'Les points pourront plus tard être échangés contre des bons d’achat.', kind: 'hors' },
        { text: 'Le marketing aimerait aussi envoyer un mail le jour de l’anniversaire du client.', kind: 'hors' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'Points = partie entière (montant TTC ÷ 10) : 95 € donnent 9 points.', q: 'ok' },
          { text: 'Plus le client dépense, plus il gagne de points.', q: 'vague' },
          { text: 'Points = montant TTC ÷ 10 arrondi au plus proche : 95 € donnent 10 points.', q: 'faux' },
        ],
        exemple: { args: [95, false], label: 'Achat de 95,00 € TTC, client standard', attendu: 9 },
      },
      {
        id: 'r2',
        choices: [
          { text: 'Pour un membre Premium, le nombre de points calculé est multiplié par 2.', q: 'ok' },
          { text: 'Les membres Premium sont avantagés.', q: 'vague' },
          { text: 'Un membre Premium gagne 2 points de plus par commande.', q: 'faux' },
        ],
        exemple: { args: [95, true], label: 'Achat de 95,00 € TTC, membre Premium', attendu: 18 },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Si le montant TTC est négatif ou nul, le nombre de points est 0.', q: 'ok' },
          { text: 'Les remboursements sont traités à part.', q: 'vague' },
          { text: 'Un remboursement retire les points correspondants.', q: 'faux' },
        ],
        exemple: { args: [-30, false], label: 'Remboursement de 30,00 € (montant −30)', attendu: 0 },
      },
    ],
    story: {
      roles: ['client fidèle', 'responsable du serveur de base de données', 'scrum master'],
      actions: ['gagner des points à chaque achat', 'recevoir un mail d’anniversaire', 'échanger mes points contre un bon'],
      benefices: ['être récompensé de ma fidélité', 'remplir la base de données', 'animer la rétrospective'],
    },
    code: {
      file: 'src/Fidelite.php', fn: 'pointsFidelite', returns: 'int',
      params: [
        { name: 'montantTtc', type: 'float', label: 'Montant TTC (€)' },
        { name: 'premium', type: 'bool', label: 'Membre Premium' },
      ],
      doc: 'Nombre de points de fidélité gagnés pour un achat.',
    },
    reference: `function pointsFidelite(float $montantTtc, bool $premium): int
{
    if ($montantTtc <= 0) {
        return 0;
    }
    $points = (int) floor($montantTtc / 10);
    return $premium ? $points * 2 : $points;
}`,
    mutants: [
      `function pointsFidelite(float $montantTtc, bool $premium): int { if ($montantTtc <= 0) { return 0; } $p = (int) round($montantTtc / 10); return $premium ? $p * 2 : $p; }`,
      `function pointsFidelite(float $montantTtc, bool $premium): int { if ($montantTtc <= 0) { return 0; } $p = (int) floor($montantTtc / 10); return $premium ? $p + 2 : $p; }`,
      `function pointsFidelite(float $montantTtc, bool $premium): int { $p = (int) floor($montantTtc / 10); return $premium ? $p * 2 : $p; }`,
      `function pointsFidelite(float $montantTtc, bool $premium): int { if ($montantTtc <= 0) { return 0; } return (int) floor($montantTtc / 10); }`,
    ],
    sql: {
      "besoin": "Pour chaque client (tous, même sans commande), le total HT de ses commandes livrées, arrondi à l’euro inférieur (0 s’il n’a rien reçu). Triés par id.",
      "usage": "le calcul des soldes de points. Pour chaque client, l’application passe ce total à la fonction du Dev (pointsFidelite). Un client absent de la liste n’a pas de compte fidélité.",
      "colonnes": [
        "id",
        "total"
      ],
      "ordered": true,
      "reference": "SELECT cl.id, CAST(COALESCE(SUM(l.qte * l.prix_ht), 0) AS INTEGER) AS total FROM client cl LEFT JOIN commande c ON c.client_id = cl.id AND c.statut = 'livree' LEFT JOIN ligne_commande l ON l.commande_id = c.id GROUP BY cl.id ORDER BY cl.id",
      "mutants": [
        "SELECT cl.id, CAST(SUM(l.qte * l.prix_ht) AS INTEGER) AS total FROM client cl JOIN commande c ON c.client_id = cl.id JOIN ligne_commande l ON l.commande_id = c.id WHERE c.statut = 'livree' GROUP BY cl.id ORDER BY cl.id",
        "SELECT cl.id, ROUND(COALESCE(SUM(l.qte * l.prix_ht), 0)) AS total FROM client cl LEFT JOIN commande c ON c.client_id = cl.id AND c.statut = 'livree' LEFT JOIN ligne_commande l ON l.commande_id = c.id GROUP BY cl.id ORDER BY cl.id",
        "SELECT cl.id, CAST(COALESCE(SUM(l.qte * l.prix_ht), 0) AS INTEGER) AS total FROM client cl LEFT JOIN commande c ON c.client_id = cl.id AND c.statut <> 'annulee' LEFT JOIN ligne_commande l ON l.commande_id = c.id GROUP BY cl.id ORDER BY cl.id"
      ]
    },
    acceptance: [
      { args: [95, false], expected: 9 },
      { args: [95, true], expected: 18 },
      { args: [9.99, false], expected: 0 },
      { args: [100, false], expected: 10 },
      { args: [-30, false], expected: 0 },
      { args: [-30, true], expected: 0 },
    ],
  },

  {
    id: 'stock', key: 'TS-65', titre: 'Quantité commandable', epic: 'Panier', valeur: 2, complexite: 2,
    team: 'b', scaffold: false,
    depends: [],
    mail: {
      subject: 'Soldes : limiter les quantités',
      sentences: [
        { text: 'Pendant les soldes, quelques clients ont vidé tout notre stock de consoles.', kind: 'contexte' },
        { text: 'Un client ne peut pas commander plus de 5 exemplaires d’un même article.', kind: 'regle', rule: 'r1' },
        { text: 'On ne peut jamais commander plus que le stock disponible.', kind: 'regle', rule: 'r2' },
        { text: 'Une quantité demandée nulle ou négative donne une quantité commandable de 0.', kind: 'regle', rule: 'r3' },
        { text: 'Un stock négatif (erreur d’inventaire) est traité comme un stock vide.', kind: 'regle', rule: 'r4' },
        { text: 'Nous voudrions aussi une alerte quand le stock passe sous 3 unités.', kind: 'hors' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'La quantité commandable ne dépasse jamais 5 par article.', q: 'ok' },
          { text: 'Les quantités sont limitées.', q: 'vague' },
          { text: 'La quantité commandable ne dépasse jamais 5 par commande, tous articles confondus.', q: 'faux' },
        ],
        exemple: { args: [8, 20], label: 'Demande de 8, stock de 20', attendu: 5 },
      },
      {
        id: 'r2',
        choices: [
          { text: 'La quantité commandable ne dépasse jamais le stock disponible.', q: 'ok' },
          { text: 'Le stock est pris en compte.', q: 'vague' },
          { text: 'Si le stock est insuffisant, la commande est refusée (quantité 0).', q: 'faux' },
        ],
        exemple: { args: [4, 2], label: 'Demande de 4, stock de 2', attendu: 2 },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Si la quantité demandée est inférieure ou égale à 0, la quantité commandable est 0.', q: 'ok' },
          { text: 'Les demandes bizarres sont ignorées.', q: 'vague' },
          { text: 'Si la quantité demandée est négative, on la prend en valeur absolue.', q: 'faux' },
        ],
        exemple: { args: [-3, 10], label: 'Demande de −3, stock de 10', attendu: 0 },
      },
      {
        id: 'r4',
        choices: [
          { text: 'Si le stock est négatif, la quantité commandable est 0.', q: 'ok' },
          { text: 'Les erreurs d’inventaire sont gérées.', q: 'vague' },
          { text: 'Si le stock est négatif, on ignore le stock et on applique seulement la limite de 5.', q: 'faux' },
        ],
        exemple: { args: [3, -2], label: 'Demande de 3, stock de −2', attendu: 0 },
      },
    ],
    story: {
      roles: ['responsable des ventes de TechShop', 'client qui aime les soldes', 'développeur back-end'],
      actions: ['limiter la quantité commandable par article', 'recevoir une alerte de stock', 'acheter tout le stock'],
      benefices: ['que le stock profite à plus de clients', 'écrire moins de code', 'avoir un tableau de bord'],
    },
    code: {
      file: 'src/Stock.php', fn: 'quantiteCommandable', returns: 'int',
      params: [
        { name: 'demande', type: 'int', label: 'Quantité demandée' },
        { name: 'stock', type: 'int', label: 'Stock disponible' },
      ],
      doc: 'Quantité réellement commandable pour un article.',
    },
    reference: `function quantiteCommandable(int $demande, int $stock): int
{
    if ($demande <= 0 || $stock <= 0) {
        return 0;
    }
    return min($demande, $stock, 5);
}`,
    mutants: [
      `function quantiteCommandable(int $demande, int $stock): int { if ($demande <= 0 || $stock <= 0) { return 0; } return min($demande, $stock); }`,
      `function quantiteCommandable(int $demande, int $stock): int { if ($demande <= 0) { return 0; } return min($demande, $stock, 5); }`,
      `function quantiteCommandable(int $demande, int $stock): int { if ($stock <= 0) { return 0; } return min(abs($demande), $stock, 5); }`,
      `function quantiteCommandable(int $demande, int $stock): int { if ($demande <= 0 || $stock <= 0) { return 0; } return $demande > $stock ? 0 : min($demande, 5); }`,
      `function quantiteCommandable(int $demande, int $stock): int { if ($demande <= 0 || $stock <= 0) { return 0; } return min($demande, $stock, 4); }`,
    ],
    sql: {
      "besoin": "Produits à réapprovisionner : stock strictement sous le seuil d’alerte. Du stock le plus bas au plus haut (puis par id).",
      "usage": "le magasinier. Il passe commande au fournisseur à partir de cette liste ; la fonction du Dev (quantiteCommandable) limite ce que les clients peuvent commander en attendant. Un produit oublié tombe en rupture.",
      "colonnes": [
        "id",
        "libelle",
        "stock"
      ],
      "ordered": true,
      "reference": "SELECT id, libelle, stock FROM produit WHERE stock < seuil_alerte ORDER BY stock, id",
      "mutants": [
        "SELECT id, libelle, stock FROM produit WHERE stock <= seuil_alerte ORDER BY stock, id",
        "SELECT id, libelle, stock FROM produit WHERE stock < seuil_alerte"
      ]
    },
    acceptance: [
      { args: [2, 10], expected: 2 },
      { args: [5, 10], expected: 5 },
      { args: [8, 20], expected: 5 },
      { args: [4, 2], expected: 2 },
      { args: [0, 10], expected: 0 },
      { args: [-3, 10], expected: 0 },
      { args: [3, -2], expected: 0 },
    ],
  },

  // ── Évolutions demandées par le client sur des lots livrés ─────────────────────────────────
  // Même fonction et même fichier que le lot d'origine : le Dev modifie le code existant sans casser
  // ce qui marchait (les tests du client rejouent aussi les anciennes règles). Elles n'arrivent qu'une
  // fois le lot d'origine en production. Aucun lot ne dépend de ces fonctions-là.

  {
    id: 'codepostal-dom', key: 'TS-66', titre: 'Livraison en outre-mer', epic: 'Commande', valeur: 3, complexite: 2,
    team: 'a', evolves: 'codepostal',
    depends: [],
    mail: {
      subject: 'Évolution : nous livrons maintenant l’outre-mer',
      sentences: [
        { text: 'Depuis le contrôle du code postal, les retours de colis ont beaucoup baissé : merci !', kind: 'contexte' },
        { text: 'Nous avons signé avec un transporteur : les codes postaux qui commencent par 971, 972 ou 974 sont désormais acceptés.', kind: 'regle', rule: 'r1' },
        { text: 'Les autres codes qui commencent par 97 ou par 98 restent refusés.', kind: 'regle', rule: 'r2' },
        { text: 'Beaucoup de clients tapent un espace au milieu du code, comme « 75 011 » : il faut l’accepter.', kind: 'regle', rule: 'r3' },
        { text: 'Les frais de port pour l’outre-mer seront revus dans un autre lot.', kind: 'hors' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'Un code postal valide qui commence par 971, 972 ou 974 est accepté.', q: 'ok' },
          { text: 'L’outre-mer est maintenant livré.', q: 'vague' },
          { text: 'Tous les codes postaux qui commencent par 97 sont acceptés.', q: 'faux' },
        ],
        exemple: { args: ['97400'], label: 'Saisie « 97400 » (La Réunion)', attendu: true },
      },
      {
        id: 'r2',
        choices: [
          { text: 'Un code qui commence par 97 sans être 971, 972 ou 974, ou qui commence par 98, est refusé.', q: 'ok' },
          { text: 'Certains territoires restent non livrés.', q: 'vague' },
          { text: 'Seuls les codes qui commencent par 98 sont refusés.', q: 'faux' },
        ],
        exemple: { args: ['97300'], label: 'Saisie « 97300 » (Guyane)', attendu: false },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Tous les espaces de la saisie (début, milieu, fin) sont retirés avant le contrôle.', q: 'ok' },
          { text: 'Les espaces sont tolérés.', q: 'vague' },
          { text: 'Un seul espace est accepté, uniquement après les deux premiers chiffres.', q: 'faux' },
        ],
        exemple: { args: ['75 011'], label: 'Saisie « 75 011 »', attendu: true },
      },
    ],
    story: {
      roles: ['client qui habite en outre-mer', 'transporteur', 'développeur'],
      actions: ['saisir mon code postal et être livré chez moi', 'choisir mon transporteur', 'refaire tout le formulaire d’adresse'],
      benefices: ['pouvoir commander sur TechShop', 'payer moins cher', 'avoir un code plus propre'],
    },
    code: {
      file: 'src/Adresse.php', fn: 'codePostalValide', returns: 'bool',
      params: [{ name: 'cp', type: 'string', label: 'Code postal saisi' }],
      doc: 'Indique si le code postal saisi est accepté pour la livraison.',
    },
    reference: `function codePostalValide(string $cp): bool
{
    $cp = str_replace(' ', '', $cp);
    if (!preg_match('/^[0-9]{5}$/', $cp)) {
        return false;
    }
    $debut = substr($cp, 0, 2);
    if ($debut === '00' || $debut === '98') {
        return false;
    }
    if ($debut === '97') {
        return in_array(substr($cp, 0, 3), ['971', '972', '974'], true);
    }
    return true;
}`,
    mutants: [
      // Le code d'avant, inchangé.
      `function codePostalValide(string $cp): bool { $cp = trim($cp); if (!preg_match('/^[0-9]{5}$/', $cp)) { return false; } $d = substr($cp, 0, 2); return $d !== '00' && $d !== '97' && $d !== '98'; }`,
      // Tout l'outre-mer en 97 accepté.
      `function codePostalValide(string $cp): bool { $cp = str_replace(' ', '', $cp); if (!preg_match('/^[0-9]{5}$/', $cp)) { return false; } $d = substr($cp, 0, 2); return $d !== '00' && $d !== '98'; }`,
      // Espaces du milieu toujours refusés.
      `function codePostalValide(string $cp): bool { $cp = trim($cp); if (!preg_match('/^[0-9]{5}$/', $cp)) { return false; } $d = substr($cp, 0, 2); if ($d === '00' || $d === '98') { return false; } if ($d === '97') { return in_array(substr($cp, 0, 3), ['971', '972', '974'], true); } return true; }`,
      // Oubli du refus des codes en 00 en réécrivant la fonction.
      `function codePostalValide(string $cp): bool { $cp = str_replace(' ', '', $cp); if (!preg_match('/^[0-9]{5}$/', $cp)) { return false; } $d = substr($cp, 0, 2); if ($d === '98') { return false; } if ($d === '97') { return in_array(substr($cp, 0, 3), ['971', '972', '974'], true); } return true; }`,
      // La Guyane (973) ajoutée par erreur.
      `function codePostalValide(string $cp): bool { $cp = str_replace(' ', '', $cp); if (!preg_match('/^[0-9]{5}$/', $cp)) { return false; } $d = substr($cp, 0, 2); if ($d === '00' || $d === '98') { return false; } if ($d === '97') { return in_array(substr($cp, 0, 3), ['971', '972', '973', '974'], true); } return true; }`,
    ],
    acceptance: [
      { args: ['97400'], expected: true },
      { args: ['97100'], expected: true },
      { args: ['97200'], expected: true },
      { args: ['97300'], expected: false },
      { args: ['97600'], expected: false },
      { args: ['98800'], expected: false },
      { args: ['75 011'], expected: true },
      { args: [' 33000 '], expected: true },
      { args: ['75011'], expected: true },
      { args: ['7501'], expected: false },
      { args: ['00150'], expected: false },
    ],
  },

  {
    id: 'fidelite-premium', key: 'TS-67', titre: 'Fidélité : Premium ×3 et plafond', epic: 'Compte client', valeur: 3, complexite: 2,
    team: 'a', evolves: 'fidelite',
    depends: [],
    mail: {
      subject: 'Évolution du programme de fidélité',
      sentences: [
        { text: 'Le programme de fidélité marche très bien, surtout chez les membres Premium.', kind: 'contexte' },
        { text: 'Pour les récompenser, les membres Premium gagneront désormais trois fois plus de points au lieu de deux.', kind: 'regle', rule: 'r1' },
        { text: 'Un même achat ne peut pas rapporter plus de 500 points.', kind: 'regle', rule: 'r2' },
        { text: 'Ce plafond s’applique au total des points de l’achat, bonus Premium compris.', kind: 'regle', rule: 'r3' },
        { text: 'Nous aimerions aussi afficher le solde de points sur la page d’accueil du compte.', kind: 'hors' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'Pour un membre Premium, le nombre de points calculé est multiplié par 3.', q: 'ok' },
          { text: 'Les membres Premium gagnent encore plus.', q: 'vague' },
          { text: 'Un membre Premium gagne 3 points de plus par achat.', q: 'faux' },
        ],
        exemple: { args: [95, true], label: 'Achat de 95,00 € TTC, membre Premium', attendu: 27 },
      },
      {
        id: 'r2',
        choices: [
          { text: 'Le nombre de points d’un achat ne dépasse jamais 500.', q: 'ok' },
          { text: 'Les gros achats sont limités.', q: 'vague' },
          { text: 'Les achats de plus de 500 € ne rapportent aucun point.', q: 'faux' },
        ],
        exemple: { args: [6000, false], label: 'Achat de 6 000,00 € TTC, client standard', attendu: 500 },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Le plafond de 500 est appliqué après la multiplication Premium.', q: 'ok' },
          { text: 'Le plafond est appliqué au bon moment.', q: 'vague' },
          { text: 'Le plafond de 500 est appliqué avant la multiplication Premium.', q: 'faux' },
        ],
        exemple: { args: [1700, true], label: 'Achat de 1 700,00 € TTC, membre Premium', attendu: 500 },
      },
    ],
    story: {
      roles: ['membre Premium', 'comptable de TechShop', 'administrateur de la base'],
      actions: ['gagner plus de points à chaque achat', 'voir mon solde sur l’accueil', 'supprimer les points expirés'],
      benefices: ['être mieux récompensé de mon abonnement', 'avoir une page plus jolie', 'libérer de la place'],
    },
    code: {
      file: 'src/Fidelite.php', fn: 'pointsFidelite', returns: 'int',
      params: [
        { name: 'montantTtc', type: 'float', label: 'Montant TTC (€)' },
        { name: 'premium', type: 'bool', label: 'Membre Premium' },
      ],
      doc: 'Nombre de points de fidélité gagnés pour un achat.',
    },
    reference: `function pointsFidelite(float $montantTtc, bool $premium): int
{
    if ($montantTtc <= 0) {
        return 0;
    }
    $points = (int) floor($montantTtc / 10);
    if ($premium) {
        $points *= 3;
    }
    return min($points, 500);
}`,
    mutants: [
      // Le code d'avant, inchangé.
      `function pointsFidelite(float $montantTtc, bool $premium): int { if ($montantTtc <= 0) { return 0; } $p = (int) floor($montantTtc / 10); return $premium ? $p * 2 : $p; }`,
      // Pas de plafond.
      `function pointsFidelite(float $montantTtc, bool $premium): int { if ($montantTtc <= 0) { return 0; } $p = (int) floor($montantTtc / 10); return $premium ? $p * 3 : $p; }`,
      // Plafond appliqué avant le bonus.
      `function pointsFidelite(float $montantTtc, bool $premium): int { if ($montantTtc <= 0) { return 0; } $p = min((int) floor($montantTtc / 10), 500); return $premium ? $p * 3 : $p; }`,
      // Plafond seulement pour les clients standard.
      `function pointsFidelite(float $montantTtc, bool $premium): int { if ($montantTtc <= 0) { return 0; } $p = (int) floor($montantTtc / 10); return $premium ? $p * 3 : min($p, 500); }`,
      // Remboursement : le contrôle du négatif a disparu.
      `function pointsFidelite(float $montantTtc, bool $premium): int { $p = (int) floor($montantTtc / 10); if ($premium) { $p *= 3; } return min($p, 500); }`,
    ],
    acceptance: [
      { args: [95, false], expected: 9 },
      { args: [95, true], expected: 27 },
      { args: [2000, false], expected: 200 },
      { args: [2000, true], expected: 500 },
      { args: [1700, true], expected: 500 },
      { args: [6000, false], expected: 500 },
      { args: [9.99, true], expected: 0 },
      { args: [-30, true], expected: 0 },
    ],
  },

  {
    id: 'stock-retrait', key: 'TS-68', titre: 'Stock : retrait en magasin', epic: 'Panier', valeur: 3, complexite: 2,
    team: 'b', evolves: 'stock',
    depends: [],
    mail: {
      subject: 'Évolution : quantités et retrait en magasin',
      sentences: [
        { text: 'Les soldes sont terminées et la limite de quantité a bien fonctionné.', kind: 'contexte' },
        { text: 'Hors soldes, un client peut maintenant commander jusqu’à 10 exemplaires d’un même article.', kind: 'regle', rule: 'r1' },
        { text: 'Les 2 dernières unités en stock sont gardées pour le retrait en magasin : elles ne sont jamais commandables en ligne.', kind: 'regle', rule: 'r2' },
        { text: 'S’il reste 2 unités ou moins, l’article n’est donc plus commandable en ligne.', kind: 'regle', rule: 'r3' },
        { text: 'Nous voudrions aussi réserver un article en ligne et le payer en magasin.', kind: 'hors' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'La quantité commandable ne dépasse jamais 10 par article.', q: 'ok' },
          { text: 'La limite de quantité est assouplie.', q: 'vague' },
          { text: 'La limite de 5 par article est supprimée.', q: 'faux' },
        ],
        exemple: { args: [12, 30], label: 'Demande de 12, stock de 30', attendu: 10 },
      },
      {
        id: 'r2',
        choices: [
          { text: 'La quantité commandable ne dépasse jamais le stock moins 2.', q: 'ok' },
          { text: 'Une partie du stock est réservée.', q: 'vague' },
          { text: 'La quantité commandable ne dépasse jamais le stock moins 1.', q: 'faux' },
        ],
        exemple: { args: [4, 5], label: 'Demande de 4, stock de 5', attendu: 3 },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Si le stock est inférieur ou égal à 2, la quantité commandable est 0.', q: 'ok' },
          { text: 'Les petits stocks sont protégés.', q: 'vague' },
          { text: 'Si le stock est inférieur à 2, la quantité commandable est 0.', q: 'faux' },
        ],
        exemple: { args: [3, 2], label: 'Demande de 3, stock de 2', attendu: 0 },
      },
    ],
    story: {
      roles: ['client qui retire en magasin', 'développeur back-end', 'comptable de TechShop'],
      actions: ['trouver encore l’article en magasin', 'payer en magasin', 'commander 50 articles d’un coup'],
      benefices: ['ne pas me déplacer pour rien', 'écrire moins de code', 'faire les inventaires plus vite'],
    },
    code: {
      file: 'src/Stock.php', fn: 'quantiteCommandable', returns: 'int',
      params: [
        { name: 'demande', type: 'int', label: 'Quantité demandée' },
        { name: 'stock', type: 'int', label: 'Stock disponible' },
      ],
      doc: 'Quantité réellement commandable pour un article.',
    },
    reference: `function quantiteCommandable(int $demande, int $stock): int
{
    $enLigne = $stock - 2;
    if ($demande <= 0 || $enLigne <= 0) {
        return 0;
    }
    return min($demande, $enLigne, 10);
}`,
    mutants: [
      // Le code d'avant, inchangé.
      `function quantiteCommandable(int $demande, int $stock): int { if ($demande <= 0 || $stock <= 0) { return 0; } return min($demande, $stock, 5); }`,
      // Limite à 10 mais sans réserve magasin.
      `function quantiteCommandable(int $demande, int $stock): int { if ($demande <= 0 || $stock <= 0) { return 0; } return min($demande, $stock, 10); }`,
      // Réserve, mais limite restée à 5.
      `function quantiteCommandable(int $demande, int $stock): int { $l = $stock - 2; if ($demande <= 0 || $l <= 0) { return 0; } return min($demande, $l, 5); }`,
      // Une seule unité réservée.
      `function quantiteCommandable(int $demande, int $stock): int { $l = $stock - 1; if ($demande <= 0 || $l <= 0) { return 0; } return min($demande, $l, 10); }`,
      // Réserve magasin appliquée seulement aux petits stocks.
      `function quantiteCommandable(int $demande, int $stock): int { $l = $stock < 10 ? $stock - 2 : $stock; if ($demande <= 0 || $l <= 0) { return 0; } return min($demande, $l, 10); }`,
    ],
    acceptance: [
      { args: [8, 20], expected: 8 },
      { args: [12, 30], expected: 10 },
      { args: [10, 12], expected: 10 },
      { args: [11, 12], expected: 10 },
      { args: [10, 11], expected: 9 },
      { args: [4, 5], expected: 3 },
      { args: [5, 3], expected: 1 },
      { args: [3, 2], expected: 0 },
      { args: [0, 10], expected: 0 },
      { args: [-3, 10], expected: 0 },
      { args: [3, -2], expected: 0 },
    ],
  },

  {
    id: 'commande-port', key: 'TS-69', titre: 'Code « livraison offerte »', epic: 'Commande', valeur: 4, complexite: 2,
    team: 'b', evolves: 'commande',
    depends: ['remise', 'livraison'],
    mail: {
      subject: 'Évolution : un code pour offrir la livraison',
      sentences: [
        { text: 'Le récapitulatif avec un seul montant a fait baisser les abandons de panier.', kind: 'contexte' },
        { text: 'Pour la fête des pères, nous lançons le code PORTOFFERT : la livraison est gratuite, quel que soit le montant.', kind: 'regle', rule: 'r1' },
        { text: 'Ce code ne donne aucune remise sur les articles.', kind: 'regle', rule: 'r2' },
        { text: 'Avec les autres codes (PROMO10 par exemple), rien ne change : la livraison est facturée comme avant.', kind: 'regle', rule: 'r3' },
        { text: 'Plus tard, on voudrait pouvoir cumuler deux codes promo.', kind: 'hors' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'Avec le code PORTOFFERT, les frais de livraison valent 0, quel que soit le montant.', q: 'ok' },
          { text: 'Le code PORTOFFERT est avantageux.', q: 'vague' },
          { text: 'Avec le code PORTOFFERT, la livraison est offerte à partir de 30 € TTC.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 20, qte: 2 }], 'PORTOFFERT'], label: '2 articles à 20,00 € HT avec PORTOFFERT', attendu: 48 },
      },
      {
        id: 'r2',
        choices: [
          { text: 'Le code PORTOFFERT ne réduit pas le prix des articles.', q: 'ok' },
          { text: 'Le code PORTOFFERT ne fait pas tout.', q: 'vague' },
          { text: 'Le code PORTOFFERT donne aussi 10 % de remise sur les articles.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 45, qte: 1 }], 'PORTOFFERT'], label: '1 article à 45,00 € HT avec PORTOFFERT', attendu: 54 },
      },
      {
        id: 'r3',
        choices: [
          { text: 'Avec un autre code que PORTOFFERT, les frais de livraison sont calculés comme avant.', q: 'ok' },
          { text: 'Les autres codes restent valables.', q: 'vague' },
          { text: 'Avec n’importe quel code promo, la livraison est offerte.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 20, qte: 2 }], 'PROMO10'], label: '2 articles à 20,00 € HT avec PROMO10', attendu: 48.1 },
      },
    ],
    story: {
      roles: ['client qui a reçu le code PORTOFFERT', 'livreur', 'testeur'],
      actions: ['ne pas payer la livraison avec mon code', 'cumuler deux codes promo', 'choisir mon créneau de livraison'],
      benefices: ['payer moins cher ma commande', 'gagner du temps', 'que les tests passent'],
    },
    code: {
      file: 'src/Commande.php', fn: 'totalCommande', returns: 'float',
      params: [
        { name: 'lignes', type: 'lignes', label: 'Lignes du panier' },
        { name: 'code', type: 'string', label: 'Code promo' },
      ],
      doc: 'Montant final à payer (articles TTC avec remise + livraison).',
    },
    reference: `function totalCommande(array $lignes, string $code): float
{
    $articles = totalAvecCode($lignes, $code);
    $port = $code === 'PORTOFFERT' ? 0.0 : fraisDePort($articles);
    return round($articles + $port, 2);
}`,
    mutants: [
      // Le code d'avant, inchangé.
      `function totalCommande(array $lignes, string $code): float { $a = totalAvecCode($lignes, $code); return round($a + fraisDePort($a), 2); }`,
      // PORTOFFERT donne aussi 10 % sur les articles.
      `function totalCommande(array $lignes, string $code): float { $a = totalAvecCode($lignes, $code === 'PORTOFFERT' ? 'PROMO10' : $code); $p = $code === 'PORTOFFERT' ? 0.0 : fraisDePort($a); return round($a + $p, 2); }`,
      // Livraison offerte avec n'importe quel code.
      `function totalCommande(array $lignes, string $code): float { $a = totalAvecCode($lignes, $code); $p = $code !== '' ? 0.0 : fraisDePort($a); return round($a + $p, 2); }`,
      // Les 4,90 € retirés même quand la livraison était déjà gratuite.
      `function totalCommande(array $lignes, string $code): float { $a = totalAvecCode($lignes, $code); $t = $a + fraisDePort($a); return round($code === 'PORTOFFERT' ? $t - 4.90 : $t, 2); }`,
    ],
    acceptance: [
      { args: [[{ prix: 20, qte: 2 }], 'PORTOFFERT'], expected: 48 },
      { args: [[{ prix: 45, qte: 1 }], 'PORTOFFERT'], expected: 54 },
      { args: [[{ prix: 9.99, qte: 1 }], 'PORTOFFERT'], expected: 11.99 },
      { args: [[{ prix: 20, qte: 2 }], ''], expected: 52.9 },
      { args: [[{ prix: 20, qte: 2 }], 'PROMO10'], expected: 48.1 },
      { args: [[{ prix: 10, qte: 1 }], 'NOEL'], expected: 16.9 },
      { args: [[{ prix: 25, qte: 2 }], ''], expected: 60 },
    ],
  },

  // ── Mode Campagne (docs/campagne.md) : jamais dans le jeu libre ─────────────────────────
  {
    id: 'etudiant', key: 'TS-70', titre: 'Remise étudiante', epic: 'Panier', valeur: 4, complexite: 5,
    team: 'a', campaign: true, scaffold: false,
    depends: [],
    mail: {
      subject: 'Une offre pour la rentrée',
      sentences: [
        { text: 'Bonjour, la rentrée approche et nous voulons attirer les étudiants sur TechShop.', kind: 'contexte' },
        { text: 'Nous voulons offrir une remise de 15 % aux étudiants sur le montant hors taxes.', kind: 'regle', rule: 'r1' },
        { text: 'Il faudra bien sûr vérifier qu’ils sont vraiment étudiants.', kind: 'regle', rule: 'r2' },
        { text: 'Pas question de donner des remises énormes sur les gros paniers.', kind: 'regle', rule: 'r3' },
        { text: 'Et pas de mélange avec nos autres codes promo.', kind: 'regle', rule: 'r4' },
        { text: 'Comme d’habitude, les prix affichés au client sont TTC.', kind: 'regle', rule: 'r5' },
        { text: 'Notre agence prépare une campagne sur les réseaux sociaux.', kind: 'contexte' },
        { text: 'Ce serait bien aussi d’avoir une remise pour les enseignants.', kind: 'hors' },
        { text: 'Il faut que ce soit en ligne avant le 1er septembre.', kind: 'contexte' },
      ],
    },
    rules: [
      {
        id: 'r1',
        choices: [
          { text: 'Un client étudiant a 15 % de remise sur le montant HT des articles.', q: 'ok' },
          { text: 'Les étudiants ont une belle remise.', q: 'vague' },
          { text: 'Un client étudiant a 15 € de remise sur le montant HT des articles.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 50, qte: 2 }], true, ''], label: '2 articles à 50,00 € HT, étudiant avec une carte valide, sans code', attendu: 102 },
      },
      {
        id: 'r2',
        choices: [
          { text: 'La remise ne s’applique que si la carte étudiante est valide à la date de la commande.', q: 'ok' },
          { text: 'Il faut vérifier que le client est bien étudiant.', q: 'vague' },
          { text: 'La remise s’applique dès que le client se déclare étudiant, même avec une carte expirée.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 50, qte: 2 }], false, ''], label: '2 articles à 50,00 € HT, carte étudiante expirée, sans code', attendu: 120 },
      },
      {
        id: 'r3',
        choices: [
          { text: 'La remise étudiante est plafonnée à 30,00 € HT par commande.', q: 'ok' },
          { text: 'La remise ne doit pas être trop élevée sur les gros paniers.', q: 'vague' },
          { text: 'La remise étudiante est plafonnée à 30 % du montant HT.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 300, qte: 1 }], true, ''], label: '1 article à 300,00 € HT, carte valide, sans code', attendu: 324 },
      },
      {
        id: 'r4',
        choices: [
          { text: 'La remise étudiante ne se cumule pas avec PROMO10 : on applique la plus avantageuse pour le client.', q: 'ok' },
          { text: 'Les remises ne doivent pas poser de problème entre elles.', q: 'vague' },
          { text: 'La remise étudiante et PROMO10 s’additionnent (25 %).', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 50, qte: 2 }], true, 'PROMO10'], label: '2 articles à 50,00 € HT, carte valide, avec PROMO10', attendu: 102 },
      },
      {
        id: 'r5',
        choices: [
          { text: 'Total TTC = montant HT après remise × 1,20, arrondi au centime.', q: 'ok' },
          { text: 'Le total tient compte de la TVA.', q: 'vague' },
          { text: 'Total TTC = montant TTC − 15 %, sans arrondi.', q: 'faux' },
        ],
        exemple: { args: [[{ prix: 9.99, qte: 1 }], true, ''], label: '1 article à 9,99 € HT, carte valide, sans code', attendu: 10.19 },
      },
    ],
    story: {
      roles: ['étudiant qui achète sur TechShop', 'agence de communication', 'enseignant'],
      actions: ['payer moins cher avec ma carte étudiante', 'voir une bannière de rentrée', 'cumuler toutes les remises'],
      benefices: ['m’équiper pour la rentrée sans dépasser mon budget', 'que le site soit plus joli', 'gagner des points de fidélité'],
    },
    code: {
      file: 'src/Etudiant.php', fn: 'totalEtudiant', returns: 'float',
      params: [
        { name: 'lignes', type: 'lignes', label: 'Lignes du panier' },
        { name: 'carteValide', type: 'bool', label: 'Carte étudiante valide à la date de la commande' },
        { name: 'code', type: 'string', label: 'Code promo' },
      ],
      doc: 'Total TTC du panier d’un client, avec la remise étudiante éventuelle.',
    },
    reference: `function totalEtudiant(array $lignes, bool $carteValide, string $code): float
{
    $ht = 0;
    foreach ($lignes as $ligne) {
        $ht += $ligne['prix'] * $ligne['qte'];
    }
    $remise = $carteValide ? min($ht * 0.15, 30) : 0;
    if ($code === 'PROMO10') {
        $remise = max($remise, $ht * 0.10);
    }
    return round(($ht - $remise) * 1.2, 2);
}`,
    mutants: [
      // Pas de plafond.
      `function totalEtudiant(array $lignes, bool $carteValide, string $code): float {
    $ht = 0; foreach ($lignes as $l) { $ht += $l['prix'] * $l['qte']; }
    $r = $carteValide ? $ht * 0.15 : 0; if ($code === 'PROMO10') { $r = max($r, $ht * 0.10); }
    return round(($ht - $r) * 1.2, 2);
}`,
      // Les deux remises s'additionnent.
      `function totalEtudiant(array $lignes, bool $carteValide, string $code): float {
    $ht = 0; foreach ($lignes as $l) { $ht += $l['prix'] * $l['qte']; }
    $r = $carteValide ? min($ht * 0.15, 30) : 0; if ($code === 'PROMO10') { $r += $ht * 0.10; }
    return round(($ht - $r) * 1.2, 2);
}`,
      // La carte n'est pas vérifiée.
      `function totalEtudiant(array $lignes, bool $carteValide, string $code): float {
    $ht = 0; foreach ($lignes as $l) { $ht += $l['prix'] * $l['qte']; }
    $r = min($ht * 0.15, 30); if ($code === 'PROMO10') { $r = max($r, $ht * 0.10); }
    return round(($ht - $r) * 1.2, 2);
}`,
      // L'étudiante l'emporte toujours, même plafonnée sous PROMO10.
      `function totalEtudiant(array $lignes, bool $carteValide, string $code): float {
    $ht = 0; foreach ($lignes as $l) { $ht += $l['prix'] * $l['qte']; }
    $r = $carteValide ? min($ht * 0.15, 30) : ($code === 'PROMO10' ? $ht * 0.10 : 0);
    return round(($ht - $r) * 1.2, 2);
}`,
      // Plafond de 30 % au lieu de 30 €.
      `function totalEtudiant(array $lignes, bool $carteValide, string $code): float {
    $ht = 0; foreach ($lignes as $l) { $ht += $l['prix'] * $l['qte']; }
    $r = $carteValide ? min($ht * 0.15, $ht * 0.30) : 0; if ($code === 'PROMO10') { $r = max($r, $ht * 0.10); }
    return round(($ht - $r) * 1.2, 2);
}`,
      // Pas d'arrondi.
      `function totalEtudiant(array $lignes, bool $carteValide, string $code): float {
    $ht = 0; foreach ($lignes as $l) { $ht += $l['prix'] * $l['qte']; }
    $r = $carteValide ? min($ht * 0.15, 30) : 0; if ($code === 'PROMO10') { $r = max($r, $ht * 0.10); }
    return ($ht - $r) * 1.2;
}`,
    ],
    acceptance: [
      { args: [[{ prix: 50, qte: 2 }], true, ''], expected: 102 },
      { args: [[{ prix: 50, qte: 2 }], false, ''], expected: 120 },
      { args: [[{ prix: 300, qte: 1 }], true, ''], expected: 324 },
      { args: [[{ prix: 50, qte: 2 }], true, 'PROMO10'], expected: 102 },
      { args: [[{ prix: 50, qte: 2 }], false, 'PROMO10'], expected: 108 },
      { args: [[{ prix: 400, qte: 1 }], true, 'PROMO10'], expected: 432 },
      { args: [[{ prix: 9.99, qte: 1 }], true, ''], expected: 10.19 },
    ],
  },
]
