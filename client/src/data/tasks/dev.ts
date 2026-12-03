import { bank } from './build'

const { ordonner, completer, trouver, choisir } = bank('dev')

// Entraînement du Dev (PHP, comme le dépôt techshop-api). Le vrai travail est dans VS Code :
// ces tâches ne doivent jamais contenir la solution d'un lot du projet.

export const DEV_TASKS = [
  // --- Tuto ---
  ordonner(
    'Remettre du code en ordre',
    'Remets les lignes de cette fonction dans le bon ordre.',
    ['function prixTtc(float $prixHt): float', '{', '    return round($prixHt * 1.2, 2);', '}'],
    { tuto: true, mono: true },
  ),
  completer(
    'Le mot-clé manquant',
    'Complète la fonction.',
    "function sousTotal(array $lignes): float\n{\n    $total = 0;\n    {{foreach|for|while}} ($lignes as $ligne) {\n        $total += $ligne['prix'] * $ligne['qte'];\n    }\n    {{return|echo|print}} $total;\n}",
    { tuto: true, mono: true },
  ),

  // --- Banque ---
  ordonner(
    'Ajouter au panier',
    'Remets les lignes dans le bon ordre.',
    [
      'function ajouter(array $lignes, string $ref, float $prix): array',
      '{',
      '    if (isset($lignes[$ref])) {',
      "        $lignes[$ref]['qte']++;",
      '    } else {',
      "        $lignes[$ref] = ['prix' => $prix, 'qte' => 1];",
      '    }',
      '    return $lignes;',
      '}',
    ],
    { mono: true },
  ),
  completer(
    'Supprimer une ligne vide',
    'Complète la condition.',
    "function changerQuantite(array $ligne, int $qte): ?array\n{\n    if ($qte {{<=|>=|===}} 0) {\n        return {{null|0|false}}; // la ligne disparaît du panier\n    }\n    $ligne['qte'] = $qte;\n    return $ligne;\n}",
    { mono: true },
  ),
  trouver(
    'Bug TS-44 : double remise',
    'Avec PROMO10, le total est trop bas. Clique sur la ligne en cause.',
    [
      'function appliquerRemise(array $panier, string $code): array',
      '{',
      "    if ($code === 'PROMO10') {",
      "        $panier['remise'] = 0.1;",
      "        foreach ($panier['lignes'] as $i => $ligne) {",
      "            $panier['lignes'][$i]['prix'] = $ligne['prix'] * (1 - $panier['remise']);",
      '        }',
      '    }',
      '    return $panier;',
      '}',
      "// totalTtc() applique déjà $panier['remise'] au sous-total",
    ],
    5,
    { d: 2, mono: true },
  ),
  trouver(
    'La boucle qui plante',
    'Cette fonction lève « Undefined array key 3 ». Clique sur la ligne fautive.',
    [
      'function totalQuantites(array $lignes): int',
      '{',
      '    $total = 0;',
      '    for ($i = 0; $i <= count($lignes); $i++) {',
      "        $total += $lignes[$i]['qte'];",
      '    }',
      '    return $total;',
      '}',
    ],
    3,
    { d: 2, mono: true },
  ),
  ordonner(
    'Lire un produit en base',
    'Remets les lignes de cette fonction PDO dans le bon ordre.',
    [
      'function produit(PDO $db, int $id): ?array',
      '{',
      "    $req = $db->prepare('SELECT * FROM produit WHERE id = :id');",
      "    $req->execute(['id' => $id]);",
      '    $ligne = $req->fetch(PDO::FETCH_ASSOC);',
      '    return $ligne === false ? null : $ligne;',
      '}',
    ],
    { d: 2, mono: true },
  ),
  completer(
    'Requête préparée',
    'Complète la fonction pour éviter toute injection SQL.',
    "function clientParEmail(PDO $db, string $email): array|false\n{\n    $req = $db->{{prepare|query|exec}}('SELECT * FROM client WHERE email = :email');\n    $req->execute([{{'email' => $email|$email|\"email = $email\"}}]);\n    return $req->fetch();\n}",
    { d: 2, mono: true },
  ),
  choisir(
    'Où ranger le code partagé ?',
    'Le montant final d’une commande a besoin du total avec remise. Que faire ?',
    [
      'Appeler la fonction existante totalAvecCode() depuis le nouveau fichier (autoload Composer)',
      'Copier-coller le calcul de la remise dans le nouveau fichier',
      'Recalculer la remise à la main dans chaque page',
      'Demander au client de calculer lui-même son total',
    ],
    [0],
    { d: 3 },
  ),
  trouver(
    'Bug remonté par la QA',
    'Le badge du panier affiche 0 alors qu’il y a des articles. Clique sur la ligne fautive.',
    [
      'function badgePanier(array $lignes): string',
      '{',
      "    $nb = array_sum(array_column($lignes, 'quantite'));",
      "    return $nb > 99 ? '99+' : (string) $nb;",
      '}',
      "// Exemple de ligne : ['prix' => 9.9, 'qte' => 2]",
    ],
    2,
    { d: 3, mono: true },
  ),
]
