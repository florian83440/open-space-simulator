import { describe, expect, it } from 'vitest'
import { baseEnvs, baseInfra, HOSTS } from '@/data/envconfig'
import { ENV_MISSIONS } from '@/data/interventions/devops'
import {
  boot, clone, createEnv, crossZone, deleteEnv, findEnv, initialState, removeVar, scoreEnvMission, setRules, setVar,
  type EnvState, type Infra,
} from './envconfig'

describe('environnements : configuration de départ', () => {
  it('la recette et la production démarrent, chacune dans sa zone', () => {
    const s = baseEnvs()
    const i = baseInfra()
    for (const e of ['recette', 'production']) {
      expect(boot(s, i, e).ok, e).toBe(true)
      expect(crossZone(s, i, e), e).toEqual([])
    }
  })
  it('le démarrage rend le message technique de la vraie erreur', () => {
    const i = baseInfra()
    const s = baseEnvs()
    removeVar(s, 'recette', 'DB_PASSWORD')
    expect(boot(s, i, 'recette').lines.join('\n')).toMatch(/Environment variable not found: "DB_PASSWORD"/)
    const t = baseEnvs()
    setVar(t, i, 'recette', 'DB_HOST', HOSTS.dbProd, false)
    expect(boot(t, i, 'recette').lines.join('\n')).toMatch(/Access denied for user 'techshop_rec'/)
    const u = baseEnvs()
    setVar(u, i, 'production', 'PAYMENT_API_KEY', 'paiement/live-2025', true)
    expect(boot(u, i, 'production').lines.join('\n')).toMatch(/revoked/)
  })
  it('les opérations refusées donnent le message de la console', () => {
    const s = baseEnvs()
    const i = baseInfra()
    expect(setVar(s, i, 'recette', 'db_host', 'x', false)).toMatch(/Nom de variable invalide/)
    expect(setVar(s, i, 'recette', 'DB_PASSWORD', 'motdepasse', true)).toMatch(/introuvable dans le coffre/)
    expect(setRules(s, 'production', { replicas: 0 })).toMatch(/réplicas/)
    expect(deleteEnv(s, 'production')).toMatch(/ne peut pas être supprimé/)
    expect(createEnv(s, { id: 'recette', name: 'X', url: 'https://x.local' })).toMatch(/existe déjà/)
  })
})

/** Solution de référence de chaque mission (une parmi d'autres). */
const SOLUTIONS: Record<string, (s: EnvState, i: Infra) => void> = {
  'env-1': (s, i) => setVar(s, i, 'recette', 'DB_PASSWORD', 'db/recette-2026', true),
  'env-2': (s, i) => {
    setVar(s, i, 'production', 'APP_DEBUG', 'false', false)
    setVar(s, i, 'production', 'LOG_LEVEL', 'warning', false)
  },
  'env-3': (s, i) => setVar(s, i, 'recette', 'MAIL_DSN', `smtp://${HOSTS.mailcatcher}:1025`, false),
  'env-4': (s) => setRules(s, 'production', { approval: true, branch: 'main' }),
  'env-5': (s, i) => {
    setVar(s, i, 'recette', 'DB_HOST', HOSTS.dbRecette, false)
    setVar(s, i, 'recette', 'DB_NAME', 'techshop_rec', false)
    setVar(s, i, 'recette', 'DB_USER', 'techshop_rec', false)
    setVar(s, i, 'recette', 'DB_PASSWORD', 'db/recette-2026', true)
  },
  'env-6': (s, i) => {
    setVar(s, i, 'production', 'PAYMENT_API_KEY', 'paiement/live-2026', true)
    setVar(s, i, 'production', 'DB_PASSWORD', 'db/production', true)
  },
  'env-7': (s, i) => {
    setVar(s, i, 'production', 'PAYMENT_API_URL', `https://${HOSTS.pay}`, false)
    setVar(s, i, 'production', 'PAYMENT_API_KEY', 'paiement/live-2026', true)
  },
  'env-8': (s, i) => {
    createEnv(s, { id: 'preprod', name: 'Préproduction', url: 'https://preprod.techshop.local', copyFrom: 'production' })
    setVar(s, i, 'preprod', 'APP_ENV', 'preprod', false)
    setVar(s, i, 'preprod', 'DB_HOST', HOSTS.dbPreprod, false)
    setVar(s, i, 'preprod', 'DB_NAME', 'techshop_pp', false)
    setVar(s, i, 'preprod', 'DB_USER', 'techshop_pp', false)
    setVar(s, i, 'preprod', 'DB_PASSWORD', 'db/preprod', true)
    setVar(s, i, 'preprod', 'CACHE_URL', `redis://${HOSTS.redisPreprod}:6379`, false)
    setVar(s, i, 'preprod', 'MAIL_DSN', `smtp://${HOSTS.mailcatcher}:1025`, false)
    setVar(s, i, 'preprod', 'PAYMENT_API_URL', `https://${HOSTS.sandbox}`, false)
    setVar(s, i, 'preprod', 'PAYMENT_API_KEY', 'paiement/test', true)
  },
  'env-9': (s, i) => {
    setRules(s, 'production', { replicas: 6 })
    setVar(s, i, 'production', 'SESSION_DRIVER', 'redis', false)
    setVar(s, i, 'production', 'CACHE_URL', `redis://${HOSTS.redisProd}:6379`, false)
  },
}

describe('missions de configuration des environnements', () => {
  it('chaque mission a une solution de référence', () => {
    expect(Object.keys(SOLUTIONS).sort()).toEqual(ENV_MISSIONS.map((m) => m.id).sort())
  })
  for (const m of ENV_MISSIONS) {
    it(`${m.id} — ${m.titre}`, () => {
      const { state, infra } = initialState(baseEnvs(), baseInfra(), m)
      const init = clone(state)
      expect(scoreEnvMission(m, state, init, infra).score, 'rien faire').toBeLessThan(1)
      SOLUTIONS[m.id]!(state, infra)
      const r = scoreEnvMission(m, state, init, infra)
      expect(r.detail, 'solution de référence').toBe(`${m.checks.length} / ${m.checks.length} points de contrôle conformes`)
    })
  }
  it('toucher à autre chose que la demande coûte un point', () => {
    const m = ENV_MISSIONS.find((x) => x.id === 'env-3')!
    const { state, infra } = initialState(baseEnvs(), baseInfra(), m)
    const init = clone(state)
    SOLUTIONS['env-3']!(state, infra)
    setVar(state, infra, 'production', 'LOG_LEVEL', 'info', false)
    expect(scoreEnvMission(m, state, init, infra).score).toBeLessThan(1)
  })
  it('dupliquer la production sans rien changer ne suffit pas pour la préproduction', () => {
    const m = ENV_MISSIONS.find((x) => x.id === 'env-8')!
    const { state, infra } = initialState(baseEnvs(), baseInfra(), m)
    const init = clone(state)
    createEnv(state, { id: 'preprod', name: 'Préproduction', url: 'https://preprod.techshop.local', copyFrom: 'production' })
    expect(findEnv(state, 'preprod')).toBeTruthy()
    expect(scoreEnvMission(m, state, init, infra).score).toBeLessThan(0.6)
  })
})
