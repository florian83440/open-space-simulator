// Base de données TechShop : schéma et jeux de données.
// - DEV_DATA : base de développement, visible dans l'appli « Base de données » ;
// - ACCEPT_DATA : données du client, INTERNES (jamais montrées). Elles contiennent les cas limites
//   (seuil pile, statut annulé, client sans commande, NULL, chaîne vide…) qui départagent une requête
//   juste d'une requête presque juste.

export const SCHEMA = `CREATE TABLE client (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  code_postal TEXT,
  inscrit_le TEXT NOT NULL
);
CREATE TABLE produit (
  id INTEGER PRIMARY KEY,
  libelle TEXT NOT NULL,
  prix_ht REAL NOT NULL CHECK (prix_ht >= 0),
  stock INTEGER NOT NULL,
  seuil_alerte INTEGER NOT NULL
);
CREATE TABLE commande (
  id INTEGER PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES client(id),
  date TEXT NOT NULL,
  statut TEXT NOT NULL CHECK (statut IN ('validee', 'livree', 'annulee')),
  code_promo TEXT REFERENCES code_promo(code)
);
CREATE TABLE ligne_commande (
  commande_id INTEGER NOT NULL REFERENCES commande(id),
  produit_id INTEGER NOT NULL REFERENCES produit(id),
  qte INTEGER NOT NULL CHECK (qte > 0),
  prix_ht REAL NOT NULL,
  PRIMARY KEY (commande_id, produit_id)
);
CREATE TABLE code_promo (
  code TEXT PRIMARY KEY,
  taux REAL NOT NULL,
  actif INTEGER NOT NULL
);`

/** Description des tables pour l'explorateur de l'appli (colonne, type, rôle). */
export const TABLES: readonly { name: string; columns: readonly [string, string, string?][] }[] = [
  { name: 'client', columns: [['id', 'INTEGER', 'clé primaire'], ['nom', 'TEXT'], ['email', 'TEXT', 'unique'], ['code_postal', 'TEXT', 'peut être NULL'], ['inscrit_le', 'TEXT', 'date']] },
  { name: 'produit', columns: [['id', 'INTEGER', 'clé primaire'], ['libelle', 'TEXT'], ['prix_ht', 'REAL'], ['stock', 'INTEGER'], ['seuil_alerte', 'INTEGER']] },
  { name: 'commande', columns: [['id', 'INTEGER', 'clé primaire'], ['client_id', 'INTEGER', '→ client.id'], ['date', 'TEXT', 'date'], ['statut', 'TEXT', 'validee | livree | annulee'], ['code_promo', 'TEXT', '→ code_promo.code, peut être NULL']] },
  { name: 'ligne_commande', columns: [['commande_id', 'INTEGER', '→ commande.id'], ['produit_id', 'INTEGER', '→ produit.id'], ['qte', 'INTEGER'], ['prix_ht', 'REAL', 'prix unitaire au moment de la commande']] },
  { name: 'code_promo', columns: [['code', 'TEXT', 'clé primaire'], ['taux', 'REAL', '0.10 = 10 %'], ['actif', 'INTEGER', '1 = actif, 0 = inactif']] },
]

type Client = [id: number, nom: string, cp: string | null]
type Produit = [id: number, libelle: string, prix: number, stock: number, seuil: number]
type Commande = [id: number, client: number, date: string, statut: 'validee' | 'livree' | 'annulee', promo: string | null]
type Ligne = [commande: number, produit: number, qte: number, prix: number]
type Code = [code: string, taux: number, actif: 0 | 1]

interface Dataset {
  clients: Client[]
  produits: Produit[]
  codes: Code[]
  commandes: Commande[]
  lignes: Ligne[]
}

const lit = (v: string | number | null) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`)
const email = (nom: string) =>
  `${nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]+/g, '.')}@exemple.fr`

/** Jeu de données → instructions INSERT. */
function inserts(d: Dataset): string {
  const rows = (table: string, cols: string, list: (string | number | null)[][]) =>
    list.length ? `INSERT INTO ${table} (${cols}) VALUES\n${list.map((r) => `  (${r.map(lit).join(', ')})`).join(',\n')};` : ''
  return [
    rows('client', 'id, nom, email, code_postal, inscrit_le', d.clients.map(([id, nom, cp]) => [id, nom, email(nom), cp, '2026-01-15'])),
    rows('produit', 'id, libelle, prix_ht, stock, seuil_alerte', d.produits),
    rows('code_promo', 'code, taux, actif', d.codes),
    rows('commande', 'id, client_id, date, statut, code_promo', d.commandes),
    rows('ligne_commande', 'commande_id, produit_id, qte, prix_ht', d.lignes),
  ].filter(Boolean).join('\n')
}

/** Base de développement (visible). */
export const DEV_DATA = inserts({
  clients: [[1, 'Alice Martin', '75011'], [2, 'Bruno Petit', '6900'], [3, 'Chloé Dubois', null], [4, 'David Leroy', '13008'], [5, 'Emma Roux', '33000'], [6, 'Farid Benali', '59O00']],
  produits: [[1, 'Clé USB 32 Go', 8.5, 40, 10], [2, 'Souris sans fil', 19.9, 5, 8], [3, 'Clavier', 34.9, 12, 10], [4, 'Câble HDMI', 6, 2, 15], [5, 'Casque audio', 59, 9, 5], [6, 'Webcam HD', 45, 3, 4]],
  codes: [['PROMO10', 0.1, 1], ['BIENVENUE', 0.05, 1], ['NOEL25', 0.25, 0]],
  commandes: [[1, 1, '2026-11-28', 'livree', null], [2, 1, '2026-12-01', 'validee', null], [3, 2, '2026-12-01', 'validee', null], [4, 4, '2026-12-02', 'annulee', null], [5, 5, '2026-12-02', 'livree', 'PROMO10'], [6, 4, '2026-12-03', 'validee', null]],
  lignes: [[1, 3, 1, 34.9], [1, 1, 2, 8.5], [2, 2, 1, 19.9], [3, 5, 1, 59], [3, 4, 2, 6], [4, 6, 1, 45], [5, 1, 3, 8.5], [5, 4, 1, 6], [6, 4, 3, 6], [6, 1, 1, 8.5]],
})

/** Données du client (INTERNES) : cas limites. */
export const ACCEPT_DATA: readonly string[] = [
  inserts({
    clients: [[1, 'Gaël Morin', '75001'], [2, 'Hana Diallo', null], [3, 'Inès Garnier', '7500'], [4, 'Jules Faure', '06100'], [5, 'Kenza Haddad', '2A004'], [6, 'Léo Simon', ''], [7, 'Maya Robin', '44000']],
    produits: [[1, 'Tapis de souris', 5, 10, 10], [2, 'Hub USB-C', 25, 0, 3], [3, 'Écran 24 pouces', 149, 4, 2], [4, 'Chargeur', 12.5, 1, 5], [5, 'Support PC', 30, 6, 6]],
    codes: [['ETE20', 0.2, 0], ['FIDELE5', 0.05, 1], ['AAA', 0.01, 1]],
    commandes: [[1, 1, '2026-11-20', 'livree', null], [2, 1, '2026-11-25', 'validee', null], [3, 3, '2026-11-26', 'validee', null], [4, 4, '2026-11-27', 'annulee', null], [5, 4, '2026-11-28', 'livree', 'FIDELE5'], [6, 7, '2026-11-29', 'validee', null], [7, 3, '2026-11-30', 'livree', null]],
    lignes: [[1, 3, 1, 149], [2, 2, 2, 25], [3, 1, 1, 4.99], [3, 2, 1, 45], [4, 1, 2, 5], [5, 5, 1, 30], [5, 4, 1, 12.5], [6, 4, 1, 12.5], [7, 1, 3, 5.33], [7, 4, 1, 12.5]],
  }),
  inserts({
    clients: [[1, 'Nora Petit', '31000'], [2, 'Omar Kaci', '310000'], [3, 'Paul Henry', '69 01'], [4, 'Rose Blanc', '01000']],
    produits: [[1, 'Lampe de bureau', 15, 2, 2], [2, 'Enceinte', 39, 1, 3], [3, 'Micro', 22, 0, 1], [4, 'Piles AA', 3, 100, 20]],
    codes: [['SOLDES', 0.3, 1], ['BLACK', 0.5, 0]],
    commandes: [[1, 1, '2026-11-02', 'validee', null], [2, 2, '2026-11-03', 'livree', 'SOLDES'], [3, 2, '2026-11-04', 'livree', null], [4, 4, '2026-11-05', 'annulee', null]],
    lignes: [[1, 2, 1, 39], [2, 1, 2, 15], [2, 4, 3, 3], [3, 3, 1, 22], [4, 4, 1, 3]],
  }),
]
