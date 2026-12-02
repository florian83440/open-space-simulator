// Exécution réelle de la suite « tests/cart.test.js » sur le src/cart.js édité par le joueur.
// Le code du joueur tourne dans un Web Worker avec un délai maximal (une boucle infinie ne fige
// pas le jeu). C'est le code du joueur sur son propre poste : en V4, ne jamais exécuter le code
// d'un autre joueur côté client sans ce même isolement.

export interface TestResult {
  name: string
  ok: boolean
  message: string
}

/**
 * Fonction autonome (aucune référence extérieure) : elle est aussi sérialisée dans le Worker.
 * Retire les `export`, évalue le module et rejoue les deux tests de tests/cart.test.js.
 */
export function runCartTests(source: string): TestResult[] {
  const body = source.replace(/^\s*import\s.*$/gm, '').replace(/\bexport\s+(default\s+)?/g, '')
  let mod: Record<string, unknown>
  try {
    mod = new Function(
      `${body}\nreturn { subtotal: typeof subtotal === 'function' ? subtotal : undefined, applyDiscount: typeof applyDiscount === 'function' ? applyDiscount : undefined, totalTTC: typeof totalTTC === 'function' ? totalTTC : undefined }`,
    )() as Record<string, unknown>
  } catch (e) {
    const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
    return [{ name: 'src/cart.js', ok: false, message: `Erreur de chargement du module — ${msg}` }]
  }
  const cases: { name: string; run: () => [unknown, unknown] }[] = [
    {
      name: 'panier > calcule le total TTC sans remise',
      run: () => [(mod.totalTTC as (c: unknown) => unknown)({ items: [{ price: 10, qty: 2 }] }), 24],
    },
    {
      name: 'panier > applique 10 % avec PROMO10',
      run: () => {
        const cart = (mod.applyDiscount as (c: unknown, k: string) => unknown)({ items: [{ price: 10, qty: 2 }] }, 'PROMO10')
        return [(mod.totalTTC as (c: unknown) => unknown)(cart), 21.6]
      },
    },
  ]
  return cases.map((c) => {
    try {
      const [got, expected] = c.run()
      return Object.is(got, expected)
        ? { name: c.name, ok: true, message: '' }
        : { name: c.name, ok: false, message: `AssertionError: expected ${String(got)} to be ${String(expected)}` }
    } catch (e) {
      return { name: c.name, ok: false, message: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }
    }
  })
}

/** Lance les tests dans un Worker isolé ; échoue proprement après `timeoutMs`. */
export function runCartTestsIsolated(source: string, timeoutMs = 2000): Promise<TestResult[]> {
  const script = `const run = ${runCartTests.toString()};\nself.onmessage = (e) => self.postMessage(run(e.data));`
  const url = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }))
  const worker = new Worker(url)
  return new Promise((resolve) => {
    const done = (r: TestResult[]) => {
      clearTimeout(timer)
      worker.terminate()
      URL.revokeObjectURL(url)
      resolve(r)
    }
    const timer = setTimeout(
      () => done([{ name: 'src/cart.js', ok: false, message: `Délai de ${timeoutMs / 1000} s dépassé (boucle infinie ?)` }]),
      timeoutMs,
    )
    worker.onmessage = (e: MessageEvent<TestResult[]>) => done(e.data)
    worker.onerror = (e) => {
      e.preventDefault()
      done([{ name: 'src/cart.js', ok: false, message: e.message || 'Erreur dans le worker' }])
    }
    worker.postMessage(source)
  })
}
