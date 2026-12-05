// Terminal d'un poste Linux (logique pure) : ip, ping, nslookup, host… Comme l'invite de commandes
// Windows (cmd.ts), les réponses découlent de l'état réseau réel du poste (cf. floor.ts).

import { INTERNET, reaches, SERVERS } from './cmd'
import type { NetStatus } from './floor'

export interface ShellHost {
  /** Nom du poste. */
  host: string
  /** Utilisateur connecté (partie locale de son adresse). */
  user: string
  /** Portable : carte Wi-Fi plutôt qu'Ethernet. */
  wifi?: boolean
}

export const SHELL_HELP = [
  'Commandes disponibles :',
  '  ip a                 Adresses des cartes réseau (ip addr show)',
  '  ip r                 Table de routage : passerelle par défaut (ip route)',
  '  sudo dhclient        Redemander une adresse au serveur DHCP',
  '  ping <hôte ou IP>    Tester la connexion (ex. ping 10.23.0.1, ping srv-intranet, ping 8.8.8.8)',
  '  nslookup <nom>       Résoudre un nom (DNS) ; host <nom> donne la version courte',
  '  cat /etc/resolv.conf Serveur DNS utilisé',
  '  hostname, whoami     Nom du poste, utilisateur connecté',
  '  clear                Effacer l’écran',
]

const iface = (h: ShellHost) => (h.wifi ? 'wlp2s0' : 'enp0s31f6')
const prefix = (mask: string | null) =>
  (mask ?? '').split('.').reduce((n, o) => n + (Number(o) >>> 0).toString(2).replace(/0/g, '').length, 0)
const broadcast = (ip: string, mask: string) => {
  const m = mask.split('.').map(Number)
  return ip.split('.').map((o, k) => (Number(o) & m[k]!) | (~m[k]! & 255)).join('.')
}
const network = (ip: string, mask: string) => {
  const m = mask.split('.').map(Number)
  return ip.split('.').map((o, k) => Number(o) & m[k]!).join('.')
}
const mac = (h: ShellHost) => `00:1a:2b:${h.host.slice(-2).toLowerCase().replace(/[^0-9a-f]/g, '0').padStart(2, '0')}:4c:5d`

function ipAddr(st: NetStatus, h: ShellHost): string[] {
  const dev = iface(h)
  const out = [
    '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000',
    '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00',
    '    inet 127.0.0.1/8 scope host lo',
  ]
  if (st.symptom === 'cable' || !st.ip || !st.mask) {
    out.push(`2: ${dev}: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 qdisc fq_codel state DOWN group default qlen 1000`, `    link/ether ${mac(h)} brd ff:ff:ff:ff:ff:ff`)
    return out
  }
  out.push(`2: ${dev}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000`, `    link/ether ${mac(h)} brd ff:ff:ff:ff:ff:ff`)
  const scope = st.symptom === 'apipa' ? 'link' : 'global dynamic'
  out.push(`    inet ${st.ip}/${prefix(st.mask)} brd ${broadcast(st.ip, st.mask)} scope ${scope} ${dev}`)
  return out
}

function ipRoute(st: NetStatus, h: ShellHost): string[] {
  if (st.symptom === 'cable' || !st.ip || !st.mask) return []
  const dev = iface(h)
  const out: string[] = []
  if (st.gateway) out.push(`default via ${st.gateway} dev ${dev} proto dhcp src ${st.ip} metric 100`)
  out.push(`${network(st.ip, st.mask)}/${prefix(st.mask)} dev ${dev} proto kernel scope link src ${st.ip} metric 100`)
  return out
}

function ping(st: NetStatus, target: string): string[] {
  const t = target.toLowerCase()
  const literal = /^\d+\.\d+\.\d+\.\d+$/.test(t)
  if (st.symptom === 'cable') return literal ? ['ping: connect: Le réseau n’est pas accessible'] : [`ping: ${target}: Échec temporaire dans la résolution du nom`]
  if (!literal && !reaches(st, '10.10.0.10')) return [`ping: ${target}: Échec temporaire dans la résolution du nom`]
  const ip = literal ? t : (SERVERS[t] ?? INTERNET[t])
  if (!ip) return [`ping: ${target}: Nom ou service inconnu`]
  // Sans passerelle (adresse autoconfigurée), aucune route hors du réseau local.
  if (!st.gateway) return ['ping: connect: Le réseau n’est pas accessible']
  const ok = reaches(st, ip)
  const out = [`PING ${target} (${ip}) 56(84) octets de données.`]
  if (ok)
    for (let k = 1; k <= 4; k++) out.push(`64 octets de ${ip} : icmp_seq=${k} ttl=${ip.startsWith('10.') ? 63 : 117} temps=${ip.startsWith('10.') ? '0.4' : 12 + k} ms`)
  out.push('', `--- statistiques ping ${target} ---`, `4 paquets transmis, ${ok ? 4 : 0} reçus, ${ok ? 0 : 100}% de perte, temps 3004 ms`)
  return out
}

function resolve(st: NetStatus, name: string, short: boolean): string[] {
  if (!reaches(st, '10.10.0.10')) return [';; communications error to 10.10.0.10#53: timed out', ';; no servers could be reached']
  const ip = SERVERS[name.toLowerCase()] ?? INTERNET[name.toLowerCase()]
  if (short) return ip ? [`${name} has address ${ip}`] : [`Host ${name} not found: 3(NXDOMAIN)`]
  const head = ['Server:\t\t10.10.0.10', 'Address:\t10.10.0.10#53', '']
  return ip ? [...head, `Name:\t${name}`, `Address: ${ip}`] : [...head, `** server can't find ${name}: NXDOMAIN`]
}

function dhclient(st: NetStatus, h: ShellHost): string[] {
  if (st.symptom === 'cable') return [`Cannot find device "${iface(h)}" carrier : le câble est-il branché ?`]
  if (st.symptom === 'apipa') return [`DHCPDISCOVER on ${iface(h)} to 255.255.255.255 port 67 interval 3`, `DHCPDISCOVER on ${iface(h)} to 255.255.255.255 port 67 interval 7`, 'No DHCPOFFERS received.']
  return [`DHCPREQUEST for ${st.ip} on ${iface(h)} to 255.255.255.255 port 67`, `DHCPACK of ${st.ip} from ${st.gateway}`, `bound to ${st.ip} -- renewal in 43200 seconds.`]
}

/** Exécute une ligne de commande ; `clear` est géré par l'interface. Les commandes sont sensibles à la casse. */
export function runShell(st: NetStatus, line: string, h: ShellHost): string[] {
  let words = line.trim().split(/\s+/).filter(Boolean)
  const sudo = words[0] === 'sudo'
  if (sudo) words = words.slice(1)
  const [c = '', ...args] = words
  if (!c) return sudo ? ['usage : sudo <commande>'] : []
  if (c === 'help' || c === 'aide') return SHELL_HELP
  if (c === 'hostname') return [h.host]
  if (c === 'whoami') return [sudo ? 'root' : h.user]
  if (c === 'pwd') return [`/home/${h.user}`]
  if (c === 'ip') {
    const [obj = '', sub = 'show'] = args
    if (!['show', 'list', 'ls'].includes(sub)) return [`Command "${sub}" is unknown, try "ip ${obj} help".`]
    if ('address'.startsWith(obj) && obj) return ipAddr(st, h)
    if ('route'.startsWith(obj) && obj) return ipRoute(st, h)
    return ['Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }', '       OBJECT := { address | route | link | neigh }', 'Essaie ip a ou ip r.']
  }
  if (c === 'ifconfig') return ['bash: ifconfig : commande introuvable', 'ifconfig n’est plus installé par défaut : utilise ip a.']
  if (c === 'ipconfig') return ['bash: ipconfig : commande introuvable', 'C’est une commande Windows : sous Linux, utilise ip a.']
  if (c === 'dhclient') return sudo ? dhclient(st, h) : ['dhclient: Permission non accordée (relance avec sudo)']
  if (c === 'ping') {
    const target = args.filter((a) => !a.startsWith('-') && !/^\d+$/.test(a) || /^\d+\.\d+\.\d+\.\d+$/.test(a))[0]
    return target ? ping(st, target) : ['ping: destination requise (ex. ping 10.23.0.1)']
  }
  if (c === 'nslookup') return args[0] ? resolve(st, args[0], false) : ['Syntaxe : nslookup <nom>']
  if (c === 'host') return args[0] ? resolve(st, args[0], true) : ['Usage: host <nom>']
  if (c === 'cat' && args[0] === '/etc/resolv.conf')
    return ['# Généré par NetworkManager', 'search techcorp.local', `nameserver ${st.symptom === 'cable' || st.symptom === 'apipa' ? '127.0.0.53' : '10.10.0.10'}`]
  if (c === 'cat') return args[0] ? [`cat: ${args[0]}: Aucun fichier ou dossier de ce type`] : []
  if (c === 'ls') return []
  return [`${c} : commande introuvable. Tape « help ».`]
}
