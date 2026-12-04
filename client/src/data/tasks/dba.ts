import { bank } from './build'

// Développeur base de données : modèle relationnel, SQL (SELECT, jointures, agrégats), intégrité,
// index, sécurité des données. Ancré sur la base TechShop (client, produit, commande,
// ligne_commande, code_promo).

const { choisir, ordonner, completer, trier, trouver } = bank('dba')

export const DBA_TASKS = [
  // --- Tuto ---
  ordonner(
    'L’ordre d’une requête SELECT',
    'Remets les clauses de la requête dans l’ordre où on les écrit.',
    ['SELECT id, nom', 'FROM client', 'WHERE code_postal LIKE \'75%\'', 'ORDER BY nom'],
    { tuto: true },
  ),
  completer(
    'Ma première requête',
    'Complète la requête : la liste des produits à moins de 10 € HT, du moins cher au plus cher.',
    'SELECT libelle, prix_ht\n{{FROM|INTO|TABLE}} produit\n{{WHERE|HAVING|IF}} prix_ht < 10\n{{ORDER BY|GROUP BY|SORT}} prix_ht;',
    { tuto: true, mono: true },
  ),

  // --- Banque ---
  trier(
    'Clé primaire ou clé étrangère ?',
    'Range chaque colonne de la base TechShop.',
    ['Clé primaire', 'Clé étrangère', 'Ni l’une ni l’autre'],
    [
      ['client.id', 0],
      ['commande.client_id', 1],
      ['ligne_commande.produit_id', 1],
      ['code_promo.code', 0],
      ['produit.prix_ht', 2],
      ['client.email', 2],
    ],
  ),
  completer(
    'Une jointure',
    'Complète : le nom du client de chaque commande.',
    'SELECT c.id, cl.nom\nFROM commande c\n{{JOIN|UNION|WITH}} client cl {{ON|WHERE|USING}} cl.id = c.client_id;',
    { mono: true },
  ),
  choisir(
    'WHERE ou HAVING ?',
    'Tu veux les commandes dont le montant total HT (somme des lignes) dépasse 100 €. Où mets-tu la condition sur la somme ?',
    ['Dans HAVING, après GROUP BY', 'Dans WHERE, avant GROUP BY', 'Dans ORDER BY', 'Dans SELECT'],
    [0],
    { d: 2 },
  ),
  completer(
    'Un agrégat',
    'Complète : le montant HT de chaque commande.',
    'SELECT commande_id, {{SUM|COUNT|MAX}}(qte * prix_ht) AS montant_ht\nFROM ligne_commande\n{{GROUP BY|ORDER BY|HAVING}} commande_id;',
    { d: 2, mono: true },
  ),
  choisir(
    'Les clients sans commande',
    'Tu veux tous les clients, y compris ceux qui n’ont jamais commandé (avec 0). Quelle jointure ?',
    ['LEFT JOIN de client vers commande', 'JOIN (jointure interne)', 'Un produit cartésien', 'Deux requêtes séparées'],
    [0],
    { d: 2 },
  ),
  trouver(
    'La requête qui oublie les annulées',
    'Le chiffre d’affaires compte aussi les commandes annulées. Clique sur la ligne à corriger.',
    [
      'SELECT SUM(l.qte * l.prix_ht) AS ca',
      'FROM commande c',
      'JOIN ligne_commande l ON l.commande_id = c.id',
      'WHERE c.date >= \'2026-12-01\';',
    ],
    3,
    { d: 2, mono: true },
  ),
  choisir(
    'NULL',
    'Quelle condition trouve les clients sans code postal renseigné ?',
    ['code_postal IS NULL', 'code_postal = NULL', 'code_postal = \'\'', 'code_postal == 0'],
    [0],
  ),
  trier(
    'Intégrité des données',
    'Range chaque contrainte selon ce qu’elle empêche.',
    ['Une valeur absente', 'Un doublon', 'Une référence vers rien', 'Une valeur hors limites'],
    [
      ['NOT NULL sur client.email', 0],
      ['UNIQUE sur client.email', 1],
      ['FOREIGN KEY commande.client_id → client.id', 2],
      ['CHECK (prix_ht >= 0)', 3],
      ['PRIMARY KEY sur code_promo.code', 1],
    ],
    { d: 2 },
  ),
  choisir(
    'Injection SQL',
    'Le Dev construit la requête en collant le code promo saisi par l’utilisateur dans la chaîne SQL. Que lui conseilles-tu ?',
    ['Une requête préparée avec paramètre (PDO::prepare)', 'Mettre le code en majuscules', 'Limiter le code à 10 caractères', 'Rien, la base vérifie toute seule'],
    [0],
    { d: 3 },
  ),
  choisir(
    'Un index utile',
    'La page « Mes commandes » est lente : elle cherche les commandes d’un client (WHERE client_id = ?). Que proposes-tu ?',
    ['Un index sur commande.client_id', 'Un index sur client.nom', 'Supprimer les vieilles commandes', 'Doubler la mémoire du serveur'],
    [0],
    { d: 3 },
  ),
]
