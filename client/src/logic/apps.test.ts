import { describe, expect, it } from 'vitest'
import { REPO_FILES } from '@/data/apps/repo'
import { appsForRole, canUseApp, ROLE_APPS } from '@/data/workstation'
import { ROLES } from '@/data/roles'
import { highlight } from '@/ui/pc/apps/code/highlight'
import { runCartTests } from './cartTests'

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
  it('outils métier réservés', () => {
    expect(canUseApp('cyber', 'siem')).toBe(true)
    expect(ROLES.filter((r) => canUseApp(r.id, 'siem')).map((r) => r.id)).toEqual(['cyber'])
    expect(ROLES.filter((r) => canUseApp(r.id, 'tests')).map((r) => r.id)).toEqual(['qa'])
  })
})

describe('tests du dépôt techshop-front', () => {
  it('le code livré contient le bug de double remise (TS-44)', () => {
    const r = runCartTests(REPO_FILES['src/cart.js']!)
    expect(r.map((x) => x.ok)).toEqual([true, false])
    expect(r[1]!.message).toContain('expected 19.44 to be 21.6')
  })
  it('une correction fait passer les tests', () => {
    const fixed = REPO_FILES['src/cart.js']!.replace(
      /cart\.items\.forEach\(\(item\) => \{\n\s*item\.price = item\.price \* \(1 - cart\.discount\)\n\s*\}\)\n/,
      '',
    )
    expect(runCartTests(fixed).every((x) => x.ok)).toBe(true)
  })
  it('une erreur de syntaxe est signalée sans planter', () => {
    const r = runCartTests('export function totalTTC( {')
    expect(r[0]!.ok).toBe(false)
    expect(r[0]!.message).toContain('Erreur de chargement')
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
})
