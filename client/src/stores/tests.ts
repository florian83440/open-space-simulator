import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export type StepResult = 'todo' | 'pass' | 'fail' | 'blocked'

export interface TestStep {
  action: string
  expected: string
  result: StepResult
  comment: string
}

export interface TestCase {
  key: string
  title: string
  story: string
  precondition: string
  steps: TestStep[]
}

const step = (action: string, expected: string): TestStep => ({ action, expected, result: 'todo', comment: '' })

const seed = (): TestCase[] => [
  {
    key: 'TC-101', title: 'Ajouter un article au panier', story: 'TS-39', precondition: 'Catalogue chargé, panier vide.',
    steps: [step('Ouvrir la fiche « Casque audio »', 'La fiche s’affiche avec le prix 59,90 €'), step('Cliquer sur « Ajouter au panier »', 'Le compteur du panier passe à 1'), step('Ouvrir le panier', 'Le casque apparaît, quantité 1, total 59,90 €')],
  },
  {
    key: 'TC-102', title: 'Remise PROMO10 puis changement de quantité', story: 'TS-44', precondition: 'Panier avec 2 articles à 10 € HT.',
    steps: [step('Saisir le code PROMO10', 'Le total TTC passe de 24,00 € à 21,60 €'), step('Passer la quantité du 1er article à 3', 'Total TTC = 32,40 € (remise 10 % une seule fois)'), step('Recharger la page', 'Le total reste 32,40 €')],
  },
  {
    key: 'TC-103', title: 'Retrouver son panier sur un autre appareil', story: 'TS-41', precondition: 'Compte client de test « client1 ».',
    steps: [step('Se connecter sur le navigateur A et ajouter 2 articles', 'Le panier contient 2 articles'), step('Se connecter avec le même compte sur le navigateur B', 'Le panier contient les 2 mêmes articles'), step('Supprimer un article sur B puis recharger A', 'Le panier de A ne contient plus qu’1 article')],
  },
  {
    key: 'TC-104', title: 'Résumé du panier dans l’en-tête', story: 'TS-42', precondition: 'Panier avec 3 articles.',
    steps: [step('Regarder l’en-tête sur la page d’accueil', 'Le badge affiche 3 et le total TTC'), step('Réduire la fenêtre à 375 px de large', 'Le badge reste visible, le total est masqué')],
  },
]

/** Campagne de tests de la QA (type Xray / TestRail). */
export const useTestsStore = defineStore('tests', () => {
  const cases = ref<TestCase[]>(seed())

  function find(key: string) {
    return cases.value.find((c) => c.key === key)
  }

  /** Statut global d'un cas : échec > bloqué > à faire > réussi. */
  function status(c: TestCase): StepResult {
    const r = c.steps.map((s) => s.result)
    if (r.includes('fail')) return 'fail'
    if (r.includes('blocked')) return 'blocked'
    if (r.includes('todo')) return 'todo'
    return 'pass'
  }

  const summary = computed(() => {
    const s = { pass: 0, fail: 0, blocked: 0, todo: 0 }
    for (const c of cases.value) s[status(c)]++
    return s
  })

  function setResult(key: string, i: number, result: StepResult) {
    const st = find(key)?.steps[i]
    if (st) st.result = result
  }

  function reset(key: string) {
    find(key)?.steps.forEach((s) => {
      s.result = 'todo'
      s.comment = ''
    })
  }

  return { cases, find, status, summary, setResult, reset }
})
