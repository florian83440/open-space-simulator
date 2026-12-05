import { describe, expect, it } from 'vitest'
import { osFor } from '@/data/workstation'
import { floorSwitch, islandStatus, islandsOf } from './floor'
import { applyPanne, PANNES } from './pannes'
import { runShell } from './shell'

const h = { host: 'pc-ilot3', user: 'yanis.morel' }
const out = (st: ReturnType<typeof islandStatus>, line: string) => runShell(st, line, h).join('\n')

describe('poste Linux', () => {
  it('Admin, Support et Cyber sont sous Linux, sauf sur un poste d’équipe', () => {
    expect(osFor('admin')).toBe('linux')
    expect(osFor('support', 'transverse')).toBe('linux')
    expect(osFor('cyber')).toBe('linux')
    expect(osFor('support', 'a')).toBe('windows')
    expect(osFor('dev')).toBe('windows')
    expect(osFor('devops', 'transverse')).toBe('windows')
  })

  it('le terminal reflète le réseau réel du poste', () => {
    const ok = islandStatus(floorSwitch(), 2)
    expect(out(ok, 'ip a')).toMatch(new RegExp(`inet ${ok.ip!.replace(/\./g, '\\.')}/24 .*scope global`))
    expect(out(ok, 'ip r')).toMatch(`default via ${ok.gateway}`)
    expect(out(ok, 'ping -c 4 srv-intranet')).toMatch(/4 reçus, 0% de perte/)
    expect(out(ok, 'nslookup srv-glpi')).toMatch(/Address: 10\.10\.0\.30/)

    const s = floorSwitch()
    applyPanne(s, PANNES.find((p) => p.id === 'port-shutdown')!, { kind: 'ilot', i: 0 })
    const cable = islandStatus(s, 0)
    expect(out(cable, 'ip a')).toMatch(/NO-CARRIER.*state DOWN/)
    expect(out(cable, 'ip r')).toBe('')
    expect(out(cable, 'ping 8.8.8.8')).toMatch(/pas accessible/)

    const z = floorSwitch()
    applyPanne(z, PANNES.find((p) => p.id === 'trunk-allowed')!, { kind: 'zone', z: 'b' })
    const apipa = islandStatus(z, islandsOf('b')[0]!)
    expect(out(apipa, 'ip a')).toMatch(/inet 169\.254\.\S+\/16 .*scope link/)
    expect(out(apipa, 'ip r')).not.toMatch(/default/)
    expect(out(apipa, 'sudo dhclient')).toMatch(/No DHCPOFFERS/)
    expect(out(apipa, 'dhclient')).toMatch(/sudo/)
  })

  it('les commandes Windows renvoient vers leur équivalent Linux', () => {
    const ok = islandStatus(floorSwitch(), 2)
    expect(out(ok, 'ipconfig')).toMatch(/ip a/)
    expect(out(ok, 'ifconfig')).toMatch(/ip a/)
    expect(out(ok, 'whoami')).toBe('yanis.morel')
  })
})
