import { describe, expect, it } from 'vitest'
import { lint, phpCall, phpLiteral, runSnippet, runSuite } from './harness'
import { nodePhp } from './nodeRunner'

const files = {
  'src/Calcul.php': `<?php
function double(int $x): int { return $x * 2; }
function bavard(): float { echo "coucou"; return 4.9; }
function casse(): int { throw new RuntimeException('non'); }
function lignes(array $l): float { return $l[0]['prix'] * $l[0]['qte']; }
`,
  'README.md': '# pas du PHP',
}

describe('harnais PHP', () => {
  it('convertit les valeurs JS en littéraux PHP', () => {
    expect(phpLiteral([{ prix: 10, qte: 2 }])).toBe("[['prix' => 10, 'qte' => 2]]")
    expect(phpLiteral("l'été \\ ok")).toBe("'l\\'été \\\\ ok'")
    expect(phpCall('f', [4.9, true, null])).toBe('f(4.9, true, null)')
  })

  it('évalue les cas : réussite, échec, exception, fonction absente, sortie parasite', async () => {
    const r = await runSuite(nodePhp, files, [
      { id: 'a', expr: 'double(21)', expected: 42 },
      { id: 'b', expr: 'double(2)', expected: 5 },
      { id: 'c', expr: 'casse()', expected: 1 },
      { id: 'd', expr: 'inconnue(1)', expected: 1 },
      { id: 'e', expr: 'bavard()', expected: 4.9 },
      { id: 'f', expr: phpCall('lignes', [[{ prix: 10.5, qte: 2 }]]), expected: 21 },
    ])
    expect(r.load).toBeNull()
    expect(r.cases.map((c) => c.ok)).toEqual([true, false, false, false, true, true])
    expect(r.cases[1]!.got).toBe('4')
    expect(r.cases[2]!.error).toContain('RuntimeException : non')
    expect(r.cases[3]!.error).toContain('inconnue')
    expect(r.output).toBe('coucou')
  })

  it('signale une erreur de syntaxe au chargement, avec le fichier et la ligne', async () => {
    const r = await runSuite(nodePhp, { 'src/A.php': '<?php\nfunction f() {\n  return 1\n}' }, [{ id: 'a', expr: 'f()', expected: 1 }])
    expect(r.load).toMatch(/ParseError.*src\/A\.php:4/)
    expect(r.cases[0]!.ok).toBe(false)
  })

  it('transforme un avertissement (variable non définie) en erreur du cas', async () => {
    const r = await runSuite(nodePhp, { 'src/A.php': '<?php function f() { return $x + 1; }' }, [{ id: 'a', expr: 'f()', expected: 1 }])
    expect(r.cases[0]!.error).toContain('Undefined variable $x')
  })

  it('php -l et php -r', async () => {
    expect(await lint(nodePhp, files, 'src/Calcul.php')).toBeNull()
    expect(await lint(nodePhp, { 'src/A.php': '<?php function ( {' }, 'src/A.php')).toContain('ligne 1')
    const s = await runSnippet(nodePhp, files, 'echo double(4);')
    expect(s).toEqual({ output: '8', error: null })
    expect((await runSnippet(nodePhp, files, 'casse();')).error).toContain('RuntimeException')
  })

  it('un exit() dans le code ne casse pas la lecture du résultat', async () => {
    const r = await runSuite(nodePhp, { 'src/A.php': '<?php function f() { exit(1); }' }, [{ id: 'a', expr: 'f()', expected: 1 }])
    expect(r.cases[0]!.ok).toBe(false)
    expect(r.load).toContain('exit')
  })
})
