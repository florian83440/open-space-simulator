import { bank } from './build'

const { ordonner, completer, trouver, choisir } = bank('dev')

export const DEV_TASKS = [
  // --- Tuto ---
  ordonner(
    'Remettre du code en ordre',
    'Remets les lignes de cette fonction dans le bon ordre.',
    ['function prixTTC(prixHT) {', '  return prixHT * 1.2', '}'],
    { tuto: true, mono: true },
  ),
  completer(
    'Le mot-clé manquant',
    'Complète la fonction.',
    'function sousTotal(items) {\n  {{return|print|stop}} items.reduce((somme, item) => somme + item.price * item.qty, 0)\n}',
    { tuto: true, mono: true },
  ),

  // --- Banque ---
  ordonner(
    'Ajouter au panier',
    'Remets les lignes dans le bon ordre.',
    [
      'function ajouter(panier, produit) {',
      '  const ligne = panier.items.find((i) => i.id === produit.id)',
      '  if (ligne) ligne.qty += 1',
      '  else panier.items.push({ ...produit, qty: 1 })',
      '  return panier',
      '}',
    ],
    { mono: true },
  ),
  completer(
    'Supprimer une ligne vide',
    'Complète la condition.',
    'function changerQuantite(ligne, qty) {\n  if (qty {{<=|>=|===}} 0) return null // la ligne disparaît du panier\n  return { ...ligne, qty }\n}',
    { mono: true },
  ),
  trouver(
    'Bug TS-44 : double remise',
    'Avec PROMO10, le total est trop bas. Clique sur la ligne fautive.',
    [
      'export function applyDiscount(cart, code) {',
      "  if (code === 'PROMO10') {",
      '    cart.discount = 0.1',
      '    cart.items.forEach((item) => {',
      '      item.price = item.price * (1 - cart.discount)',
      '    })',
      '  }',
      '  return cart',
      '}',
      '// totalTTC applique déjà cart.discount sur le sous-total',
    ],
    4,
    { d: 2, mono: true },
  ),
  trouver(
    'La boucle qui plante',
    'Cette fonction lève « Cannot read properties of undefined ». Clique sur la ligne fautive.',
    [
      'function totalQuantites(items) {',
      '  let total = 0',
      '  for (let i = 0; i <= items.length; i++) {',
      '    total += items[i].qty',
      '  }',
      '  return total',
      '}',
    ],
    2,
    { d: 2, mono: true },
  ),
  ordonner(
    'Charger les produits',
    'Remets les lignes de cette fonction asynchrone dans le bon ordre.',
    [
      'async function chargerProduits() {',
      "  const res = await fetch('/api/products')",
      "  if (!res.ok) throw new Error('Chargement impossible')",
      '  const produits = await res.json()',
      '  return produits.filter((p) => p.stock > 0)',
      '}',
    ],
    { d: 2, mono: true },
  ),
  completer(
    'Livraison offerte',
    'Complète la règle RG-07 (livraison gratuite dès 50 € TTC, sinon 4,90 €).',
    'function fraisLivraison(totalTTC) {\n  return totalTTC {{>=|<|===}} 50 ? {{0|4.9|50}} : 4.9\n}',
    { d: 2, mono: true },
  ),
  choisir(
    'Implémenter TS-41',
    'Panier persistant pour un client connecté : quelle approche choisir ?',
    [
      'Enregistrer le panier côté serveur (API) à chaque modification, et le recharger à la connexion',
      'Garder le panier uniquement dans une variable JavaScript de la page',
      'Envoyer le panier par e-mail au client',
      'Stocker le panier dans un cookie sur l’appareil uniquement',
    ],
    [0],
    { d: 3 },
  ),
  trouver(
    'Bug remonté par la QA',
    'Le badge du panier affiche « NaN ». Clique sur la ligne fautive.',
    [
      'function badgePanier(panier) {',
      '  const nb = panier.items.reduce((s, i) => s + i.quantite, 0)',
      '  return nb > 99 ? "99+" : String(nb)',
      '}',
      '// Exemple de ligne : { id: 3, price: 9.9, qty: 2 }',
    ],
    1,
    { d: 3, mono: true },
  ),
]
