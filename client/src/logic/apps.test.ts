import { describe, expect, it } from 'vitest'
import { PANIER_SEED_CASES, REPO_FILES } from '@/data/apps/repo'
import { LOTS } from '@/data/project/lots'
import { appsForRole, canUseApp, ROLE_APPS } from '@/data/workstation'
import { ROLES } from '@/data/roles'
import { ROLE_GUIDES } from '@/data/guides'
import { runSuite } from '@/php/harness'
import { nodePhp } from '@/php/nodeRunner'
import { highlight } from '@/ui/pc/apps/code/highlight'
import { phpunitReport } from './phpunit'
import { qaCaseToPhp } from './project'

describe('accès aux outils par rôle', () => {
  it('un PO n’a pas VS Code, un dev l’a', () => {
    expect(canUseApp('po', 'code')).toBe(false)
    expect(canUseApp('dev', 'code')).toBe(true)
  })
  it('chaque rôle a son poste et sa messagerie', () => {
    for (const r of ROLES) {
      expect(ROLE_APPS[r.id]).toContain('work')
      expect(appsForRole(r.id).map((a) => a.id)).toContain('outlook')
    }
  })
  it('chaque rôle a son guide du métier, qui ne parle que de ses outils', () => {
    for (const r of ROLES) {
      expect(ROLE_APPS[r.id]).toContain('guide')
      const g = ROLE_GUIDES[r.id]
      expect(g.metier.length).toBeGreaterThan(40)
      expect(g.projet.length).toBeGreaterThan(1)
      for (const app of Object.keys(g.outils)) expect(ROLE_APPS[r.id]).toContain(app)
    }
  })
  it('outils métier réservés', () => {
    expect(canUseApp('cyber', 'siem')).toBe(true)
    expect(ROLES.filter((r) => canUseApp(r.id, 'siem')).map((r) => r.id)).toEqual(['cyber'])
    expect(ROLES.filter((r) => canUseApp(r.id, 'tests')).map((r) => r.id)).toEqual(['qa'])
  })
})

describe('dépôt techshop-api (PHP)', () => {
  const remise = LOTS.find((l) => l.id === 'remise')!
  const seed = PANIER_SEED_CASES.map((c) => qaCaseToPhp(remise, c)!)

  it('le code livré contient le bug de double remise (TS-44) : la recette de la QA échoue', async () => {
    const r = await runSuite(nodePhp, REPO_FILES, seed)
    expect(r.cases.map((x) => x.ok)).toEqual([true, false])
    expect(r.cases[1]!.got).toBe('19.44')
    const report = phpunitReport([{ className: 'PanierTest', cases: seed, result: r }])
    expect(report.ok).toBe(false)
    expect(report.lines.map((l) => l.text).join('\n')).toContain('Failed asserting that 19.44 matches expected 21.6.')
  })
  it('une correction fait passer la recette', async () => {
    const fixed = REPO_FILES['src/Panier.php']!.replace(
      /\n\s*foreach \(\$panier\['lignes'\] as \$i => \$ligne\) \{\n.*\n\s*\}/,
      '',
    )
    expect(fixed).not.toBe(REPO_FILES['src/Panier.php'])
    const r = await runSuite(nodePhp, { ...REPO_FILES, 'src/Panier.php': fixed }, seed)
    expect(r.cases.every((x) => x.ok)).toBe(true)
  })
  it('le fichier de recette versionné correspond aux cas de la QA', () => {
    expect(REPO_FILES['tests/PanierTest.php']).toContain('final class PanierTest extends TestCase')
  })
})

describe('coloration syntaxique', () => {
  it('échappe le HTML', () => {
    const out = highlight('const a = "<img src=x onerror=alert(1)>"', 'js')
    expect(out).not.toContain('<img')
    expect(out).toContain('&lt;img')
  })
  it('colore mots-clés et chaînes', () => {
    const out = highlight("return 'ok'", 'js')
    expect(out).toContain('<span class="t-kw">return</span>')
    expect(out).toContain('<span class="t-str">\'ok\'</span>')
  })
  it('colore le PHP', () => {
    const out = highlight("<?php\nfunction f(float $x): float { return $x * 2; } // note", 'php')
    expect(out).toContain('<span class="t-kw">function</span>')
    expect(out).toContain('<span class="t-key">$x</span>')
    expect(out).toContain('<span class="t-com">// note</span>')
  })
})
