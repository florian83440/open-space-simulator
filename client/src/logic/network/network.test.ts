import { describe, expect, it } from 'vitest'
import { ADMIN_INTERVENTIONS } from '@/data/interventions/admin'
import { exec, newSession, prompt } from './cli'
import { decide, poolOk, snapshot, type FirewallState } from './firewall'
import { initialFirewall, initialSwitch, scoreIntervention, type FirewallIntervention, type Intervention, type SwitchIntervention } from './interventions'
import { baseSwitch, linkStatus, outletPort, type SwitchState } from './switch'
import { baseFirewall } from './firewall'

const iv = (id: string) => ADMIN_INTERVENTIONS.find((x) => x.id === id) as Intervention
const run = (s: SwitchState, lines: string[]) => {
  const ses = newSession()
  const out: string[] = []
  for (const l of lines) out.push(...exec(s, ses, l))
  return { ses, out }
}
const solveSwitch = (id: string, patch: [string, number][], lines: string[]) => {
  const x = iv(id) as SwitchIntervention
  const init = initialSwitch(x)
  const s = initialSwitch(x)
  for (const [o, p] of patch) s.patch[outletPort(o)] = p
  run(s, lines)
  return scoreIntervention(x, { sw: s, fw: baseFirewall() }, { sw: init, fw: baseFirewall() })
}
const solveFw = (id: string, edit: (f: FirewallState) => void) => {
  const x = iv(id) as FirewallIntervention
  const init = initialFirewall(x)
  const f = initialFirewall(x)
  edit(f)
  f.applied = snapshot(f)
  return scoreIntervention(x, { sw: baseSwitch(), fw: f }, { sw: baseSwitch(), fw: init })
}

describe('console du switch', () => {
  it('modes, abréviations et invites', () => {
    const s = baseSwitch()
    const ses = newSession()
    expect(prompt(s, ses)).toBe('SW-ETAGE-01>')
    exec(s, ses, 'en')
    exec(s, ses, 'conf t')
    expect(prompt(s, ses)).toBe('SW-ETAGE-01(config)#')
    exec(s, ses, 'int range GigabitEthernet0/13 - 15')
    expect(prompt(s, ses)).toBe('SW-ETAGE-01(config-if-range)#')
    expect(exec(s, ses, 's')[0]).toContain('Ambiguous')
    expect(exec(s, ses, 'no')[0]).toContain('Incomplete')
    expect(exec(s, ses, 'blabla')[0]).toContain('Invalid')
    exec(s, ses, 'sw acc vlan 20')
    expect(s.running.ports[13]!.vlan).toBe(20)
    exec(s, ses, 'end')
    expect(prompt(s, ses)).toBe('SW-ETAGE-01#')
    expect(exec(s, ses, 'sh vlan br').join('\n')).toContain('Gi0/14')
  })
  it('crée le VLAN manquant et journalise les liens', () => {
    const s = baseSwitch()
    s.devices['B4-01'] = 'PC'
    s.patch[13] = 13
    const { out } = run(s, ['enable', 'configure terminal', 'interface gi0/13', 'switchport access vlan 50', 'no shutdown'])
    expect(out.join('\n')).toContain('Creating vlan 50')
    expect(out.join('\n')).toContain('changed state to up')
    expect(linkStatus(s, 13)).toBe('connected')
  })
  it('« do » et l’aide', () => {
    const s = baseSwitch()
    const ses = newSession()
    expect(exec(s, ses, '?').join('\n')).toContain('enable')
    run(s, [])
    exec(s, ses, 'enable')
    exec(s, ses, 'conf t')
    expect(exec(s, ses, 'do sh int status').join('\n')).toContain('connected')
    expect(prompt(s, ses)).toBe('SW-ETAGE-01(config)#')
  })
})

describe('interventions switch', () => {
  const save = ['end', 'write memory']
  it('tuto : brancher le poste', () => {
    expect(solveSwitch('adm-sw-1', [['B4-01', 13]], ['en', 'conf t', 'int gi0/13', 'sw mode access', 'sw access vlan 20', 'no shut', ...save]).score).toBe(1)
  })
  it('oublier d’enregistrer coûte des points', () => {
    expect(solveSwitch('adm-sw-1', [['B4-01', 13]], ['en', 'conf t', 'int gi0/13', 'sw access vlan 20', 'no shut']).score).toBeLessThan(1)
  })
  it('trois postes', () => {
    const lines = ['en', 'conf t', 'int range gi0/14-16', 'sw mode access', 'sw access vlan 20', 'no shut']
    for (const n of [2, 3, 4]) lines.push(`int gi0/${12 + n}`, `description POSTE B4-0${n}`)
    expect(solveSwitch('adm-sw-2', [['B4-02', 14], ['B4-03', 15], ['B4-04', 16]], [...lines, ...save]).score).toBe(1)
  })
  it('VLAN imprimantes', () => {
    expect(solveSwitch('adm-sw-3', [['IMP-02', 18]], ['en', 'conf t', 'vlan 40', 'name IMPRIMANTES', 'int range gi0/17-18', 'sw access vlan 40', 'no shut', ...save]).score).toBe(1)
  })
  it('isoler le poste infecté (le bon port, pas celui de la doc)', () => {
    expect(solveSwitch('adm-sw-4', [], ['en', 'conf t', 'int gi0/9', 'shutdown', 'description QUARANTAINE', ...save]).score).toBe(1)
    expect(solveSwitch('adm-sw-4', [], ['en', 'conf t', 'int gi0/7', 'shutdown', 'description QUARANTAINE', ...save]).score).toBeLessThan(0.6)
  })
  it('borne Wi-Fi en trunk', () => {
    const r = solveSwitch('adm-sw-5', [['SR2-01', 20]], ['en', 'conf t', 'vlan 30', 'name INVITES', 'exit', 'int gi0/20', 'switchport mode trunk', 'switchport trunk allowed vlan 20,30', 'no shutdown', ...save])
    expect(r.score).toBe(1)
  })
})

describe('pare-feu et VPN', () => {
  it('pool privé sans chevauchement', () => {
    expect(poolOk('10.8.0.0/24')).toBe(true)
    expect(poolOk('192.168.20.0/24')).toBe(false)
    expect(poolOk('8.8.8.0/24')).toBe(false)
    expect(poolOk('10.8.0.0')).toBe(false)
  })
  it('première règle qui correspond, refus implicite', () => {
    const f = baseFirewall()
    expect(decide(f, '192.168.20.15', '1.1.1.1', 'HTTPS')).toBe('autoriser')
    expect(decide(f, '192.168.20.15', '1.1.1.1', 'SSH')).toBe('refuser')
  })
  const rule = (id: number, src: string, dst: string, services: FirewallState['rules'][0]['services'], action: 'autoriser' | 'refuser' = 'autoriser') =>
    ({ id, name: 'r' + id, src, dst, services, action, enabled: true })
  const above = (f: FirewallState, ...r: FirewallState['rules']) => f.rules.splice(f.rules.length - 1, 0, ...r)

  it('tuto : débloquer le télétravail', () => {
    const r = solveFw('adm-fw-1', (f) => {
      f.vpn = { enabled: true, type: 'ipsec-ikev2', pool: '10.8.0.0/24', auth: 'annuaire', group: 'GG-Teletravail', mfa: true }
      above(f, rule(20, 'VPN-NOMADES', 'LAN-BUREAUTIQUE', ['RDP']), rule(21, 'VPN-NOMADES', 'SRV-RECETTE', ['HTTPS']))
    })
    expect(r.score).toBe(1)
  })
  it('une règle sous « Tout refuser » ne sert à rien', () => {
    const r = solveFw('adm-fw-2', (f) => f.rules.push(rule(20, 'VPN-NOMADES', 'SRV-RECETTE', ['HTTPS'])))
    expect(r.score).toBeLessThan(1)
    expect(solveFw('adm-fw-2', (f) => above(f, rule(20, 'VPN-NOMADES', 'SRV-RECETTE', ['HTTPS']))).score).toBe(1)
  })
  it('PPTP ou tout ouvrir n’est pas conforme', () => {
    const r = solveFw('adm-fw-1', (f) => {
      f.vpn = { enabled: true, type: 'pptp', pool: '10.8.0.0/24', auth: 'locale', group: '', mfa: false }
      above(f, rule(20, 'VPN-NOMADES', 'TOUS', ['TOUS']))
    })
    expect(r.score).toBeLessThanOrEqual(0.5)
  })
  it('réparer le VPN et appliquer le moindre privilège', () => {
    expect(solveFw('adm-fw-3', (f) => Object.assign(f.vpn, { pool: '10.8.0.0/24', group: 'GG-Teletravail', mfa: true })).score).toBe(1)
    expect(solveFw('adm-fw-4', (f) => {
      f.rules.shift()
      above(f, rule(20, 'VPN-NOMADES', 'LAN-BUREAUTIQUE', ['RDP']), rule(21, 'VPN-NOMADES', 'SRV-RECETTE', ['HTTPS']))
    }).score).toBe(1)
  })
  it('non appliqué = sans effet', () => {
    const x = iv('adm-fw-3') as FirewallIntervention
    const f = initialFirewall(x)
    Object.assign(f.vpn, { pool: '10.8.0.0/24', group: 'GG-Teletravail', mfa: true })
    expect(scoreIntervention(x, { sw: baseSwitch(), fw: f }, { sw: baseSwitch(), fw: initialFirewall(x) }).score).toBeLessThan(0.5)
  })
})
