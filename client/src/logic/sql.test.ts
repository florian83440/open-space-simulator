import { describe, expect, it } from 'vitest'
import { ACCEPT_DATA, DEV_DATA, SCHEMA } from '@/data/project/database'
import { LOTS } from '@/data/project/lots'
import { nodePhp } from '@/php/nodeRunner'
import { isSelectOnly, runSql, sameResult, scoreQuery } from './sql'

const ALL = [DEV_DATA, ...ACCEPT_DATA]

describe('base SQLite (PDO dans PHP WebAssembly)', () => {
  it('charge le schéma et les données, et lit une requête', async () => {
    const r = await runSql(nodePhp, SCHEMA, DEV_DATA, 'SELECT count(*) AS n FROM client')
    expect(r).toMatchObject({ ok: true, cols: ['n'], rows: [[6]] })
    for (const d of ACCEPT_DATA) expect((await runSql(nodePhp, SCHEMA, d, 'SELECT 1')).ok).toBe(true)
  }, 60_000)

  it('rend une erreur lisible et compte les lignes modifiées', async () => {
    const bad = await runSql(nodePhp, SCHEMA, DEV_DATA, 'SELECT nom FROM clients')
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.error).toMatch(/no such table/)
    const upd = await runSql(nodePhp, SCHEMA, DEV_DATA, "UPDATE produit SET stock = 0 WHERE id <= 2")
    expect(upd).toMatchObject({ ok: true, changes: 2 })
  }, 60_000)

  it('ne publie qu’une seule requête de lecture', () => {
    expect(isSelectOnly('SELECT 1;')).toBe(true)
    expect(isSelectOnly('-- commentaire\nWITH t AS (SELECT 1) SELECT * FROM t')).toBe(true)
    expect(isSelectOnly("SELECT ';' AS x")).toBe(true)
    expect(isSelectOnly('DELETE FROM client')).toBe(false)
    expect(isSelectOnly('SELECT 1; DROP TABLE client')).toBe(false)
  })

  it('compare les résultats sans tenir compte des noms de colonnes ni des arrondis', () => {
    const a = { ok: true as const, cols: ['id', 'm'], rows: [[1, 10.5], [2, '3']], changes: null }
    const b = { ok: true as const, cols: ['x', 'y'], rows: [[2, 3], [1, 10.5000001]], changes: null }
    expect(sameResult(a, b, false)).toBe(true)
    expect(sameResult(a, b, true)).toBe(false)
  })
})

describe('requêtes des lots (vérifiées en SQL réel)', () => {
  for (const lot of LOTS.filter((l) => l.sql)) {
    const need = lot.sql!
    it(`${lot.key} : la référence répond, chaque presque-juste est départagée`, async () => {
      for (const d of ALL) {
        const r = await runSql(nodePhp, SCHEMA, d, need.reference)
        expect(r.ok, JSON.stringify(r)).toBe(true)
        if (r.ok) expect(r.cols).toEqual(need.colonnes)
      }
      expect((await scoreQuery(nodePhp, SCHEMA, ALL, need, need.reference)).score).toBe(1)
      for (const m of need.mutants) {
        const s = await scoreQuery(nodePhp, SCHEMA, ALL, need, m)
        expect(s.score, m).toBeLessThan(1)
      }
    }, 60_000)
  }
})
