// Dépôt « techshop-front » ouvert dans VS Code. Le bug de TS-44 (remise appliquée deux fois)
// est réellement présent dans src/cart.js : il servira au futur mini-jeu Dev.

export const REPO_NAME = 'techshop-front'

export const REPO_FILES: Record<string, string> = {
  'package.json': `{
  "name": "techshop-front",
  "version": "1.11.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "test": "vitest run",
    "build": "vite build"
  },
  "dependencies": {
    "vue": "^3.5.0"
  },
  "devDependencies": {
    "vite": "^6.0.0",
    "vitest": "^3.0.0"
  }
}
`,
  'README.md': `# TechShop — front

Boutique en ligne du client TechShop.

## Lancer le projet

\`\`\`bash
npm install
npm run dev
\`\`\`

## Tests

\`\`\`bash
npm test
\`\`\`
`,
  'src/cart.js': `// Panier : calcul des totaux.
const TVA = 0.2

export function subtotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0)
}

export function applyDiscount(cart, code) {
  if (code === 'PROMO10') {
    cart.discount = 0.1
    cart.items.forEach((item) => {
      item.price = item.price * (1 - cart.discount)
    })
  }
  return cart
}

export function totalTTC(cart) {
  const ht = subtotal(cart.items) * (1 - (cart.discount || 0))
  return Math.round(ht * (1 + TVA) * 100) / 100
}
`,
  'src/api.js': `// Appels au back-end TechShop.
const BASE_URL = '/api'

export async function getProducts() {
  const res = await fetch(\`\${BASE_URL}/products\`)
  if (!res.ok) throw new Error('Impossible de charger les produits')
  return res.json()
}

export async function saveCart(userId, cart) {
  return fetch(\`\${BASE_URL}/users/\${userId}/cart\`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cart),
  })
}
`,
  'src/main.js': `import { createApp } from 'vue'
import App from './App.vue'
import './styles.css'

createApp(App).mount('#app')
`,
  'src/styles.css': `:root {
  --brand: #0c8599;
  --text: #1b2430;
}

body {
  margin: 0;
  font-family: system-ui, sans-serif;
  color: var(--text);
}

.btn-primary {
  background: var(--brand);
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 8px 16px;
}
`,
  'tests/cart.test.js': `import { describe, it, expect } from 'vitest'
import { applyDiscount, totalTTC } from '../src/cart.js'

describe('panier', () => {
  it('calcule le total TTC sans remise', () => {
    const cart = { items: [{ price: 10, qty: 2 }] }
    expect(totalTTC(cart)).toBe(24)
  })

  it('applique 10 % avec PROMO10', () => {
    const cart = applyDiscount({ items: [{ price: 10, qty: 2 }] }, 'PROMO10')
    expect(totalTTC(cart)).toBe(21.6)
  })
})
`,
  'index.html': `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <title>TechShop</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
`,
}
