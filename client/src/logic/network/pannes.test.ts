import { describe, expect, it } from 'vitest'
import { exec, newSession } from './cli'
import { runCommand } from './cmd'
import { allRestored, brokenIslands, floorSwitch, islandStatus, islandsOf, wifiStatus, ZONE_VLAN } from './floor'
import { adminResult, affectedIslands, applyPanne, diagnosisQuality, PANNES, supportPoints, type PanneTarget } from './pannes'
import { clone, type SwitchState } from './switch'

/** Correction tapée à la console (ou au brassage), comme le ferait l'Admin. */
function fix(s: SwitchState, id: string, t: PanneTarget) {
  const ses = newSession()
  const run = (...lines: string[]) => lines.forEach((l) => exec(s, ses, l))
  const i = t.kind === 'ilot' ? t.i : 0
  const vlan = t.kind === 'zone' ? ZONE_VLAN[t.z] : 0
  run('enable', 'configure terminal')
  if (id === 'port-shutdown') run(`interface gi0/${i + 1}`, 'no shutdown')
  if (id === 'mauvais-vlan') run(`interface gi0/${i + 1}`, `switchport access vlan ${ZONE_VLAN[['a', 'b', 'transverse', 'a', 'b', 'transverse'][i] as 'a']}`)
  if (id === 'port-trunk') run(`interface gi0/${i + 1}`, 'switchport mode access')
  if (id === 'brassage') s.patch[i + 1] = i + 1
  if (id === 'trunk-allowed') run('interface gi0/24', 'switchport trunk allowed vlan 10,21,22,23')
  if (id === 'vlan-supprime') run(`vlan ${vlan}`, 'name RETABLI')
  run('end', 'write memory')
}

const targets = (scope: 'ilot' | 'zone'): PanneTarget[] =>
  scope === 'ilot' ? [0, 1, 2, 3, 4, 5].map((i) => ({ kind: 'ilot', i })) : (['a', 'b', 'transverse'] as const).map((z) => ({ kind: 'zone', z }))

describe('réseau de production de l’open space', () => {
  it('la configuration de référence dessert tous les îlots et le Wi-Fi', () => {
    const s = floorSwitch()
    expect(allRestored(s)).toBe(true)
    expect(islandStatus(s, 1).ip).toBe('10.22.0.20')
    expect(wifiStatus(s, 'transverse').symptom).toBe('ok')
  })

  for (const def of PANNES)
    it(`${def.id} : coupe exactement sa cible, se répare à la console, clôture parfaite`, () => {
      for (const t of targets(def.scope)) {
        const base = floorSwitch()
        const s = clone(base)
        const touched = applyPanne(s, def, t)
        expect(brokenIslands(s)).toEqual(affectedIslands(t))
        if (t.kind === 'zone') expect(wifiStatus(s, t.z).symptom).not.toBe('ok')
        expect(adminResult(s, base, touched, 10).ok).toBeLessThan(4)
        fix(s, def.id, t)
        expect(allRestored(s)).toBe(true)
        expect(adminResult(s, base, touched, 30)).toMatchObject({ ok: 4, total: 4 })
        expect(adminResult(s, base, touched, 90).ok).toBe(3)
      }
    })

  it('casser autre chose en dépannant coûte un point de contrôle', () => {
    const base = floorSwitch()
    const s = clone(base)
    const t: PanneTarget = { kind: 'ilot', i: 2 }
    const touched = applyPanne(s, PANNES[0]!, t)
    fix(s, 'port-shutdown', t)
    const ses = newSession()
    for (const l of ['enable', 'conf t', 'interface gi0/15', 'description TEST', 'end', 'write memory']) exec(s, ses, l)
    expect(adminResult(s, base, touched, 20).ok).toBe(3)
  })

  it('les symptômes au poste orientent le diagnostic sans donner la cause', () => {
    const s = floorSwitch()
    applyPanne(s, PANNES.find((p) => p.id === 'port-shutdown')!, { kind: 'ilot', i: 0 })
    expect(runCommand(islandStatus(s, 0), 'ipconfig', 'PC-1').join('\n')).toMatch(/Média déconnecté/)
    const z = floorSwitch()
    applyPanne(z, PANNES.find((p) => p.id === 'trunk-allowed')!, { kind: 'zone', z: 'b' })
    const st = islandStatus(z, islandsOf('b')[0]!)
    expect(runCommand(st, 'ipconfig', 'PC-2').join('\n')).toMatch(/169\.254\./)
    expect(runCommand(st, 'ipconfig /renew', 'PC-2').join('\n')).toMatch(/serveur DHCP/)
    const w = floorSwitch()
    applyPanne(w, PANNES.find((p) => p.id === 'mauvais-vlan')!, { kind: 'ilot', i: 0 })
    const wn = islandStatus(w, 0)
    expect(wn.symptom).toBe('wrongnet')
    expect(runCommand(wn, `ping ${wn.gateway}`, 'PC-3').join('\n')).toMatch(/reçus = 4/)
    expect(runCommand(wn, 'ping srv-intranet', 'PC-3').join('\n')).toMatch(/reçus = 0/)
    expect(runCommand(islandStatus(floorSwitch(), 0), 'ping srv-intranet', 'PC-4').join('\n')).toMatch(/reçus = 4/)
  })

  it('barème du support : bonne portée et test sur place', () => {
    expect(diagnosisQuality('ilot', 'ilot')).toBe(1)
    expect(diagnosisQuality('ilot', 'zone')).toBe(0.5)
    expect(diagnosisQuality('zone', 'redemarrer')).toBe(0)
    expect(supportPoints(1, true)).toBe(15)
    expect(supportPoints(1, false)).toBeLessThan(15)
  })
})
