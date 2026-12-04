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
    team: 'b',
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
    team: 'a',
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
    team: 'b',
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
    team: 'a',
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
    team: 'b',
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
]
