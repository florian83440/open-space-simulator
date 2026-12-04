import { describe, expect, it } from 'vitest'
import { baseDirectory, OU } from '@/data/ad'
import { AD_MISSIONS } from '@/data/interventions/ad'
import {
  addMember, createGroup, createUser, DISABLED_OU, DOMAIN_ADMINS, effectiveAccess, initialDirectory, memberOf, moveObject,
  passwordOk, removeMember, resetPassword, scoreAdMission, setAce, updateUser, type AdState,
} from './ad'

const mission = (id: string) => AD_MISSIONS.find((m) => m.id === id)!
const PWD = 'Provisoire!2026'

describe('annuaire : règles de la console', () => {
  it('stratégie de mot de passe', () => {
    const u = { sam: 'emma.caron', prenom: 'Emma', nom: 'Caron' }
    expect(passwordOk('court1!', u)).toBe(false)
    expect(passwordOk('toutenminuscules', u)).toBe(false)
    expect(passwordOk('Emma.Caron2026!', u)).toBe(false)
    expect(passwordOk(PWD, u)).toBe(true)
  })
  it('imbrication des groupes et accès effectif (AGDLP)', () => {
    const s = baseDirectory()
    expect(effectiveAccess(s, 'karim.benali', 'Projets')).toBe('modification')
    expect(effectiveAccess(s, 'claire.martin', 'Projets')).toBe('lecture')
    expect(effectiveAccess(s, 'hugo.petit', 'RH')).toBe('aucun')
    expect(effectiveAccess(s, 'lucas.mercier', 'Commun')).toBe('modification')
    expect(addMember(s, 'admin', 'GG-CourrierSud', 'DL-Projets-M')).toMatch(/ne peut pas être membre/)
    expect(addMember(s, 'admin', 'DL-Projets-M', 'GG-CourrierSud')).toMatch(/déjà membre/)
  })
  it('la délégation du support : comptes oui, structure et administrateurs non', () => {
    const s = baseDirectory()
    expect(resetPassword(s, 'support', 'hugo.petit', PWD, true, true)).toBeNull()
    expect(resetPassword(s, 'support', 'thomas.girard', PWD, true, true)).toMatch(/Accès refusé/)
    expect(addMember(s, 'support', DOMAIN_ADMINS, 'hugo.petit')).toMatch(/Accès refusé/)
    expect(createGroup(s, 'support', { name: 'GG-Test', ou: OU.groupes, scope: 'globale' })).toMatch(/Accès refusé/)
    expect(addMember(s, 'support', 'GG-Teletravail', 'hugo.petit')).toBeNull()
  })
})

/** Solution de référence de chaque mission (une parmi d'autres). */
const SOLUTIONS: Record<string, (s: AdState) => void> = {
  'ad-adm-1': (s) => {
    createUser(s, 'admin', { prenom: 'Emma', nom: 'Caron', sam: 'emma.caron', ou: OU.cs, title: 'Développeuse', dept: 'Courrier Sud', password: PWD, mustChange: true, enabled: true })
    addMember(s, 'admin', 'GG-CourrierSud', 'emma.caron')
    addMember(s, 'admin', 'GG-Developpeurs', 'emma.caron')
  },
  'ad-adm-2': (s) => {
    updateUser(s, 'admin', 'lucas.mercier', { enabled: false, description: 'Départ le 04/12' })
    for (const g of ['GG-AutresEquipes', 'GG-Developpeurs', 'GG-Teletravail']) removeMember(s, 'admin', g, 'lucas.mercier')
    moveObject(s, 'admin', 'user', 'lucas.mercier', DISABLED_OU)
  },
  'ad-adm-3': (s) => {
    addMember(s, 'admin', 'GG-Teletravail', 'julie.roux')
    addMember(s, 'admin', 'GG-Teletravail', 'camille.fabre')
  },
  'ad-adm-4': (s) => {
    moveObject(s, 'admin', 'user', 'malik.diallo', OU.cs)
    updateUser(s, 'admin', 'malik.diallo', { dept: 'Courrier Sud' })
    removeMember(s, 'admin', 'GG-VolDeNuit', 'malik.diallo')
    addMember(s, 'admin', 'GG-CourrierSud', 'malik.diallo')
  },
  'ad-adm-5': (s) => {
    createUser(s, 'admin', { prenom: 'Lina', nom: 'Perrin', sam: 'lina.perrin', ou: OU.stagiaires, title: 'Stagiaire QA', dept: 'Vol de Nuit', password: PWD, mustChange: true, enabled: true })
    updateUser(s, 'admin', 'lina.perrin', { expires: '2027-02-26' })
    addMember(s, 'admin', 'GG-Stagiaires', 'lina.perrin')
    addMember(s, 'admin', 'GG-VolDeNuit', 'lina.perrin')
  },
  'ad-adm-6': (s) => {
    createGroup(s, 'admin', { name: 'GG-QA', ou: OU.groupes, scope: 'globale' })
    addMember(s, 'admin', 'GG-QA', 'julie.roux')
    addMember(s, 'admin', 'GG-QA', 'camille.fabre')
    createGroup(s, 'admin', { name: 'DL-Recette-M', ou: OU.groupes, scope: 'domaine-local' })
    createGroup(s, 'admin', { name: 'DL-Recette-L', ou: OU.groupes, scope: 'domaine-local' })
    addMember(s, 'admin', 'DL-Recette-M', 'GG-QA')
    addMember(s, 'admin', 'DL-Recette-L', 'GG-Developpeurs')
    setAce(s, 'admin', 'Recette', 'DL-Recette-M', 'modification')
    setAce(s, 'admin', 'Recette', 'DL-Recette-L', 'lecture')
  },
  'ad-adm-7': (s) => {
    removeMember(s, 'admin', DOMAIN_ADMINS, 'karim.benali')
    updateUser(s, 'admin', 'tom.lemaire', { enabled: false })
    removeMember(s, 'admin', 'GG-Stagiaires', 'tom.lemaire')
    removeMember(s, 'admin', 'GG-CourrierSud', 'tom.lemaire')
    moveObject(s, 'admin', 'user', 'tom.lemaire', DISABLED_OU)
    removeMember(s, 'admin', 'DL-RH-M', 'hugo.petit')
  },
  'ad-sup-1': (s) => void updateUser(s, 'support', 'amandine.leroy', { unlock: true }),
  'ad-sup-2': (s) => void resetPassword(s, 'support', 'chloe.garnier', PWD, true, true),
  'ad-sup-3': (s) => {
    updateUser(s, 'support', 'bastien.roche', { enabled: true })
    resetPassword(s, 'support', 'bastien.roche', PWD, true, true)
  },
  'ad-sup-4': (s) => void addMember(s, 'support', 'GG-LecteursCommercial', 'hugo.petit'),
  'ad-sup-5': (s) => void addMember(s, 'support', 'GG-CourrierSud', 'helene.vidal'),
}

describe('missions d’annuaire', () => {
  it('chaque rôle a 2 tutos et au moins 3 missions', () => {
    for (const role of ['admin', 'support'] as const) {
      const pool = AD_MISSIONS.filter((m) => m.role === role)
      expect(pool.filter((m) => m.tuto).length).toBe(2)
      expect(pool.length).toBeGreaterThanOrEqual(5)
    }
  })
  for (const m of AD_MISSIONS) {
    it(`${m.id} : ne rien faire ne suffit pas, la solution de référence a tout bon`, () => {
      const base = baseDirectory()
      const init = initialDirectory(base, m)
      const idle = scoreAdMission(m, structuredClone(init), init)
      expect(idle.score).toBeLessThan(1)
      const s = structuredClone(init)
      expect(SOLUTIONS[m.id], `solution de ${m.id}`).toBeDefined()
      SOLUTIONS[m.id]!(s)
      const r = scoreAdMission(m, s, init)
      expect(r.detail).toBe(`${m.checks.length} / ${m.checks.length} points de contrôle conformes`)
    })
  }
  it('un raccourci « tout le monde admin » est pénalisé', () => {
    const m = mission('ad-sup-5')
    const init = initialDirectory(baseDirectory(), m)
    const s = structuredClone(init)
    addMember(s, 'admin', DOMAIN_ADMINS, 'helene.vidal')
    setAce(s, 'admin', 'Projets', 'helene.vidal', 'modification')
    expect(scoreAdMission(m, s, init).score).toBeLessThan(0.5)
    expect(memberOf(s, 'helene.vidal')).toContain(DOMAIN_ADMINS)
  })
})
