// Invite de commandes d'un poste Windows (logique pure) : ipconfig, ping, nslookup… Les réponses
// découlent de l'état réseau réel du poste (cf. floor.ts) : c'est l'outil de diagnostic du support.

import type { NetStatus } from './floor'

export const SERVERS: Record<string, string> = {
  'srv-intranet': '10.10.0.20', intranet: '10.10.0.20', 'srv-glpi': '10.10.0.30', glpi: '10.10.0.30',
  'srv-git': '10.10.0.40', git: '10.10.0.40', 'srv-db-01': '10.10.0.50', 'jira.techcorp.local': '10.10.0.60', jira: '10.10.0.60',
}
export const INTERNET: Record<string, string> = { '8.8.8.8': '8.8.8.8', 'www.qwant.com': '194.187.168.99', 'qwant.com': '194.187.168.99' }

export const CMD_HELP = [
  'Commandes disponibles :',
  '  ipconfig            Configuration IP du poste',
  '  ipconfig /all       Configuration détaillée (adresse MAC, DHCP, DNS)',
  '  ipconfig /renew     Redemander une adresse au serveur DHCP',
  '  ping <hôte ou IP>   Tester la connexion (ex. ping 10.21.0.1, ping srv-intranet, ping 8.8.8.8)',
  '  nslookup <nom>      Résoudre un nom (DNS)',
  '  hostname            Nom du poste',
  '  cls                 Effacer l’écran',
]

const dots = (label: string) => `   ${label} ${'. '.repeat(Math.max(1, Math.floor((36 - label.length) / 2)))}: `

function ipconfig(st: NetStatus, all: boolean, host: string): string[] {
  const out = ['', 'Configuration IP de Windows', '']
  if (all) out.push(`${dots('Nom de l’hôte')}${host}`, `${dots('Suffixe DNS principal')}techcorp.local`, '')
  out.push('Carte Ethernet Ethernet :', '')
  if (st.symptom === 'cable') {
    out.push(`${dots('Statut du média')}Média déconnecté`, `${dots('Suffixe DNS propre à la connexion')}`)
    return [...out, '']
  }
  out.push(`${dots('Suffixe DNS propre à la connexion')}${st.symptom === 'apipa' ? '' : 'techcorp.local'}`)
  if (all) out.push(`${dots('Adresse physique')}00-1A-2B-${host.slice(-2).padStart(2, '0')}-4C-5D`, `${dots('DHCP activé')}Oui`)
  out.push(`${dots(st.symptom === 'apipa' ? 'Adresse IPv4 de liaison locale (autoconfigurée)' : 'Adresse IPv4')}${st.ip}`)
  out.push(`${dots('Masque de sous-réseau')}${st.mask}`, `${dots('Passerelle par défaut')}${st.gateway ?? ''}`)
  if (all && st.gateway) out.push(`${dots('Serveur DHCP')}${st.gateway}`, `${dots('Serveurs DNS')}10.10.0.10`)
  return [...out, '']
}

/** Le poste joint-il cette adresse ? */
export function reaches(st: NetStatus, ip: string): boolean {
  if (st.symptom === 'cable' || st.symptom === 'apipa' || !st.gateway) return false
  if (ip === st.gateway || ip === st.ip) return true
  // Réseau d'une autre équipe : le pare-feu filtre l'accès aux serveurs internes.
  if (st.symptom === 'wrongnet' && ip.startsWith('10.10.')) return false
  return true
}

function ping(st: NetStatus, target: string): string[] {
  const t = target.toLowerCase()
  const ip = /^\d+\.\d+\.\d+\.\d+$/.test(t) ? t : (SERVERS[t] ?? INTERNET[t])
  if (!ip) return ['', `La requête Ping n’a pas pu trouver l’hôte ${target}. Vérifiez le nom et essayez à nouveau.`, '']
  if (st.symptom === 'cable') return ['', 'La transmission a échoué. Défaillance générale.', '']
  if (!/^\d/.test(t) && st.symptom === 'apipa') return ['', `La requête Ping n’a pas pu trouver l’hôte ${target}. Vérifiez le nom et essayez à nouveau.`, '']
  const head = `Envoi d’une requête 'Ping'  ${ip} avec 32 octets de données :`
  const ok = reaches(st, ip)
  const lines = Array.from({ length: 4 }, (_, k) => (ok ? `Réponse de ${ip} : octets=32 temps=${ip.startsWith('10.') ? '<1' : 12 + k}ms TTL=${ip.startsWith('10.') ? 127 : 117}` : 'Délai d’attente de la demande dépassé.'))
  return ['', head, ...lines, '', `Statistiques Ping pour ${ip}:`, `    Paquets : envoyés = 4, reçus = ${ok ? 4 : 0}, perdus = ${ok ? 0 : 4} (perte ${ok ? 0 : 100}%),`, '']
}

function nslookup(st: NetStatus, name: string): string[] {
  if (!name) return ['', 'Syntaxe : nslookup <nom>', '']
  if (!reaches(st, '10.10.0.10')) return ['', 'DNS request timed out.', '    timeout was 2 seconds.', `*** Le délai de la requête sur le serveur 10.10.0.10 a expiré`, '']
  const ip = SERVERS[name.toLowerCase()] ?? INTERNET[name.toLowerCase()]
  if (!ip) return ['', 'Serveur :   srv-dns.techcorp.local', 'Address:  10.10.0.10', '', `*** srv-dns.techcorp.local ne parvient pas à trouver ${name} : Non-existent domain`, '']
  return ['', 'Serveur :   srv-dns.techcorp.local', 'Address:  10.10.0.10', '', `Nom :    ${name}`, `Address:  ${ip}`, '']
}

/** Exécute une ligne de commande ; `cls` est géré par l'interface. */
export function runCommand(st: NetStatus, line: string, host: string): string[] {
  const [cmd = '', ...args] = line.trim().split(/\s+/)
  const c = cmd.toLowerCase()
  const a = args.join(' ').toLowerCase()
  if (!c) return []
  if (c === 'help' || c === '?' || c === 'aide') return CMD_HELP
  if (c === 'hostname') return [host]
  if (c === 'ipconfig') {
    if (a === '/renew') {
      if (st.symptom === 'cable') return ['', 'Aucune opération ne peut être effectuée sur Ethernet lorsque son média est déconnecté.', '']
      if (st.symptom === 'apipa')
        return ['', 'Une erreur s’est produite lors du renouvellement de l’interface Ethernet : impossible de contacter votre serveur DHCP. Le délai d’attente de la demande a expiré.', '']
      return ipconfig(st, false, host)
    }
    if (a === '/release') return ['', 'Pas d’adresse libérée : utilise plutôt ipconfig /renew pour un test.', '']
    return ipconfig(st, a === '/all', host)
  }
  if (c === 'ping') return args[0] ? ping(st, args[0]) : ['', 'Syntaxe : ping <hôte ou adresse IP>', '']
  if (c === 'nslookup') return nslookup(st, args[0] ?? '')
  return [`'${cmd}' n’est pas reconnu en tant que commande interne ou externe. Tape « help ».`]
}
