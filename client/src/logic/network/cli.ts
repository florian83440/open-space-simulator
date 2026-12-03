// Console du switch (pur) : un sous-ensemble réaliste des commandes d'un switch d'entreprise
// (modes utilisateur / privilégié / configuration, abréviations, « ? » pour l'aide sur la forme).

import { linkStatus, PORT_COUNT, portName, type SwitchState } from './switch'

export type Mode = 'user' | 'priv' | 'config' | 'vlan' | 'if'

export interface CliSession {
  mode: Mode
  /** Interfaces en cours de configuration (mode interface ou plage). */
  ifaces: number[]
  vlan: number | null
}

export const newSession = (): CliSession => ({ mode: 'user', ifaces: [], vlan: null })

export function prompt(s: SwitchState, ses: CliSession): string {
  const h = s.running.hostname
  switch (ses.mode) {
    case 'user':
      return `${h}>`
    case 'priv':
      return `${h}#`
    case 'config':
      return `${h}(config)#`
    case 'vlan':
      return `${h}(config-vlan)#`
    case 'if':
      return ses.ifaces.length > 1 ? `${h}(config-if-range)#` : `${h}(config-if)#`
  }
}

// ---------------------------------------------------------------------------------------------
// Grammaire : mots-clés abrégeables, paramètres <num> <iface> <list> <word> <text>

type Ctx = { s: SwitchState; ses: CliSession; args: string[]; out: string[] }
interface Cmd {
  modes: Mode[]
  words: string[]
  help: string
  run: (c: Ctx) => void
}

const INVALID = "% Invalid input detected at '^' marker."
const INCOMPLETE = '% Incomplete command.'

function parseIface(tok: string): number | null {
  const m = /^gi0\/(\d+)$/i.exec(tok)
  const n = m ? Number(m[1]) : NaN
  return n >= 1 && n <= PORT_COUNT ? n : null
}

/** « gi0/13-15,gi0/20 » → [13, 14, 15, 20]. */
function parseRange(text: string): number[] | null {
  const out: number[] = []
  for (const part of text.split(',').map((p) => p.trim()).filter(Boolean)) {
    const m = /^gi0\/(\d+)(?:-(\d+))?$/i.exec(part)
    if (!m) return null
    const a = Number(m[1])
    const b = m[2] ? Number(m[2]) : a
    if (a < 1 || b > PORT_COUNT || b < a) return null
    for (let i = a; i <= b; i++) if (!out.includes(i)) out.push(i)
  }
  return out.length ? out : null
}

function parseVlanList(text: string): number[] | null {
  const out: number[] = []
  for (const part of text.split(',').map((p) => p.trim()).filter(Boolean)) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part)
    if (!m) return null
    const a = Number(m[1])
    const b = m[2] ? Number(m[2]) : a
    if (a < 1 || b > 4094 || b < a || b - a > 200) return null
    for (let i = a; i <= b; i++) if (!out.includes(i)) out.push(i)
  }
  return out.length ? out.sort((x, y) => x - y) : null
}

const vlanId = (t: string) => {
  const n = Number(t)
  return Number.isInteger(n) && n >= 1 && n <= 4094 ? n : null
}

function linkLog(s: SwitchState, n: number, out: string[]) {
  const st = linkStatus(s, n)
  if (st === 'disabled') out.push(`%LINK-5-CHANGED: Interface ${portName(n)}, changed state to administratively down`)
  else if (st === 'connected') {
    out.push(`%LINK-3-UPDOWN: Interface ${portName(n)}, changed state to up`)
    out.push(`%LINEPROTO-5-UPDOWN: Line protocol on Interface ${portName(n)}, changed state to up`)
  } else out.push(`%LINK-3-UPDOWN: Interface ${portName(n)}, changed state to down`)
}

const pad = (t: string, n: number) => (t.length >= n ? t.slice(0, n) : t + ' '.repeat(n - t.length))

function showVlan(s: SwitchState, out: string[]) {
  out.push('VLAN Name                             Status    Ports')
  out.push('---- -------------------------------- --------- -------------------------------')
  const ids = Object.keys(s.running.vlans).map(Number).sort((a, b) => a - b)
  for (const id of ids) {
    const ports = s.running.ports
      .map((p, i) => (p.mode === 'access' && p.vlan === id ? portName(i + 1) : null))
      .filter((x): x is string => !!x)
    const chunks: string[] = []
    for (let i = 0; i < ports.length; i += 4) chunks.push(ports.slice(i, i + 4).join(', '))
    out.push(`${pad(String(id), 4)} ${pad(s.running.vlans[id]!, 32)} active    ${chunks[0] ?? ''}`)
    for (const c of chunks.slice(1)) out.push(`${' '.repeat(48)}${c}`)
  }
}

function showStatus(s: SwitchState, out: string[]) {
  out.push('Port      Name               Status       Vlan       Duplex  Speed Type')
  s.running.ports.forEach((p, i) => {
    const st = linkStatus(s, i + 1)
    const up = st === 'connected'
    out.push(
      `${pad(portName(i + 1), 9)} ${pad(p.description, 18)} ${pad(st, 12)} ${pad(p.mode === 'trunk' ? 'trunk' : String(p.vlan), 10)} ${pad(up ? 'a-full' : 'auto', 7)} ${pad(up ? 'a-1000' : 'auto', 5)} 10/100/1000BaseTX`,
    )
  })
}

function showConfig(cfg: SwitchState['running'], out: string[]) {
  out.push('Building configuration...', '', '!', `hostname ${cfg.hostname}`, '!')
  for (const id of Object.keys(cfg.vlans).map(Number).sort((a, b) => a - b)) {
    if (id === 1) continue
    out.push(`vlan ${id}`, ` name ${cfg.vlans[id]}`, '!')
  }
  cfg.ports.forEach((p, i) => {
    out.push(`interface GigabitEthernet0/${i + 1}`)
    if (p.description) out.push(` description ${p.description}`)
    if (p.mode === 'trunk') {
      out.push(' switchport mode trunk')
      if (p.allowed.length) out.push(` switchport trunk allowed vlan ${p.allowed.join(',')}`)
    } else {
      out.push(' switchport mode access')
      if (p.vlan !== 1) out.push(` switchport access vlan ${p.vlan}`)
    }
    if (p.shutdown) out.push(' shutdown')
    out.push('!')
  })
  out.push('end')
}

const ifaces = (c: Ctx) => c.ses.ifaces.map((n) => c.s.running.ports[n - 1]!)
const CONF: Mode[] = ['config', 'vlan', 'if']

const COMMANDS: Cmd[] = [
  { modes: ['user'], words: ['enable'], help: 'Passer en mode privilégié', run: (c) => void (c.ses.mode = 'priv') },
  { modes: ['priv'], words: ['disable'], help: 'Revenir en mode utilisateur', run: (c) => void (c.ses.mode = 'user') },
  { modes: ['priv'], words: ['configure', 'terminal'], help: 'Entrer en mode configuration', run: (c) => {
    c.out.push('Enter configuration commands, one per line.  End with CNTL/Z.')
    c.ses.mode = 'config'
  } },
  { modes: ['user', 'priv'], words: ['show', 'vlan', 'brief'], help: 'Afficher les VLAN et leurs ports', run: (c) => showVlan(c.s, c.out) },
  { modes: ['user', 'priv'], words: ['show', 'vlan'], help: 'Afficher les VLAN et leurs ports', run: (c) => showVlan(c.s, c.out) },
  { modes: ['user', 'priv'], words: ['show', 'interfaces', 'status'], help: 'État des ports', run: (c) => showStatus(c.s, c.out) },
  { modes: ['priv'], words: ['show', 'running-config'], help: 'Configuration en cours', run: (c) => showConfig(c.s.running, c.out) },
  { modes: ['priv'], words: ['show', 'startup-config'], help: 'Configuration enregistrée (au démarrage)', run: (c) => showConfig(c.s.startup, c.out) },
  { modes: ['priv'], words: ['copy', 'running-config', 'startup-config'], help: 'Enregistrer la configuration', run: (c) => {
    c.s.startup = JSON.parse(JSON.stringify(c.s.running))
    c.out.push('Destination filename [startup-config]?', 'Building configuration...', '[OK]')
  } },
  { modes: ['priv'], words: ['write', 'memory'], help: 'Enregistrer la configuration', run: (c) => {
    c.s.startup = JSON.parse(JSON.stringify(c.s.running))
    c.out.push('Building configuration...', '[OK]')
  } },
  { modes: ['priv'], words: ['write'], help: 'Enregistrer la configuration (write memory)', run: (c) => {
    c.s.startup = JSON.parse(JSON.stringify(c.s.running))
    c.out.push('Building configuration...', '[OK]')
  } },
  { modes: ['priv'], words: ['exit'], help: 'Quitter le mode privilégié', run: (c) => void (c.ses.mode = 'user') },
  { modes: ['user'], words: ['exit'], help: 'Fermer la session', run: (c) => void c.out.push('Session terminée. Appuie sur Entrée pour te reconnecter.') },

  { modes: CONF, words: ['hostname', '<word>'], help: 'Nommer le switch', run: (c) => void (c.s.running.hostname = c.args[0]!) },
  { modes: CONF, words: ['vlan', '<num>'], help: 'Créer / modifier un VLAN', run: (c) => {
    const id = vlanId(c.args[0]!)
    if (!id) return void c.out.push(INVALID)
    if (!c.s.running.vlans[id]) c.s.running.vlans[id] = `VLAN${String(id).padStart(4, '0')}`
    Object.assign(c.ses, { mode: 'vlan', vlan: id, ifaces: [] })
  } },
  { modes: CONF, words: ['no', 'vlan', '<num>'], help: 'Supprimer un VLAN', run: (c) => {
    const id = vlanId(c.args[0]!)
    if (!id || id === 1) return void c.out.push(id === 1 ? '%Default VLAN 1 may not be deleted.' : INVALID)
    delete c.s.running.vlans[id]
  } },
  { modes: CONF, words: ['interface', 'range', '<text>'], help: 'Configurer une plage de ports (gi0/13-15)', run: (c) => {
    const r = parseRange(c.args[0]!)
    if (!r) return void c.out.push(INVALID)
    Object.assign(c.ses, { mode: 'if', ifaces: r, vlan: null })
  } },
  { modes: CONF, words: ['interface', '<iface>'], help: 'Configurer un port (gi0/12)', run: (c) => {
    const n = parseIface(c.args[0]!)
    if (!n) return void c.out.push(INVALID)
    Object.assign(c.ses, { mode: 'if', ifaces: [n], vlan: null })
  } },
  { modes: ['vlan'], words: ['name', '<word>'], help: 'Nommer le VLAN', run: (c) => void (c.s.running.vlans[c.ses.vlan!] = c.args[0]!) },
  { modes: ['if'], words: ['switchport', 'mode', 'access'], help: 'Port d’accès (un poste, un VLAN)', run: (c) => ifaces(c).forEach((p) => (p.mode = 'access')) },
  { modes: ['if'], words: ['switchport', 'mode', 'trunk'], help: 'Port trunk (plusieurs VLAN étiquetés)', run: (c) => ifaces(c).forEach((p) => (p.mode = 'trunk')) },
  { modes: ['if'], words: ['switchport', 'access', 'vlan', '<num>'], help: 'VLAN du port d’accès', run: (c) => {
    const id = vlanId(c.args[0]!)
    if (!id) return void c.out.push(INVALID)
    if (!c.s.running.vlans[id]) {
      c.out.push('% Access VLAN does not exist. Creating vlan ' + id)
      c.s.running.vlans[id] = `VLAN${String(id).padStart(4, '0')}`
    }
    ifaces(c).forEach((p) => (p.vlan = id))
  } },
  { modes: ['if'], words: ['switchport', 'trunk', 'allowed', 'vlan', '<text>'], help: 'VLAN autorisés sur le trunk (20,30)', run: (c) => {
    const list = parseVlanList(c.args[0]!.replace(/\s+/g, ''))
    if (!list) return void c.out.push(INVALID)
    ifaces(c).forEach((p) => (p.allowed = list))
  } },
  { modes: ['if'], words: ['description', '<text>'], help: 'Décrire le port', run: (c) => ifaces(c).forEach((p) => (p.description = c.args[0]!.slice(0, 40))) },
  { modes: ['if'], words: ['no', 'description'], help: 'Effacer la description', run: (c) => ifaces(c).forEach((p) => (p.description = '')) },
  { modes: ['if'], words: ['shutdown'], help: 'Désactiver le port', run: (c) => {
    for (const n of c.ses.ifaces) {
      const was = c.s.running.ports[n - 1]!.shutdown
      c.s.running.ports[n - 1]!.shutdown = true
      if (!was) linkLog(c.s, n, c.out)
    }
  } },
  { modes: ['if'], words: ['no', 'shutdown'], help: 'Activer le port', run: (c) => {
    for (const n of c.ses.ifaces) {
      const was = c.s.running.ports[n - 1]!.shutdown
      c.s.running.ports[n - 1]!.shutdown = false
      if (was) linkLog(c.s, n, c.out)
    }
  } },
  { modes: ['vlan', 'if'], words: ['exit'], help: 'Revenir au mode configuration', run: (c) => void Object.assign(c.ses, { mode: 'config', ifaces: [], vlan: null }) },
  { modes: ['config'], words: ['exit'], help: 'Quitter le mode configuration', run: (c) => void (c.ses.mode = 'priv') },
  { modes: CONF, words: ['end'], help: 'Revenir au mode privilégié', run: (c) => void Object.assign(c.ses, { mode: 'priv', ifaces: [], vlan: null }) },
]

/** Normalise les noms d'interface : « GigabitEthernet 0/1 », « g0/1 », « gi0/13 - 15 » → gi0/1, gi0/13-15. */
function normalize(line: string): string {
  return line
    .trim()
    .replace(/\b(?:g|gi|gig|giga|gigabit|gigabitethernet)\s*(\d+\/\d+)/gi, 'gi$1')
    .replace(/(gi\d+\/\d+)\s*-\s*(?:gi\d+\/)?(\d+)/gi, '$1-$2')
    .replace(/\s*,\s*/g, ',')
}

type Match = { cmd: Cmd; args: string[] } | { error: string }

function match(cmd: Cmd, toks: string[], raw: string): { ok: true; args: string[] } | { ok: false; partial: boolean } {
  const args: string[] = []
  for (let i = 0; i < cmd.words.length; i++) {
    const w = cmd.words[i]!
    const t = toks[i]
    if (t === undefined) return { ok: false, partial: i > 0 }
    if (w === '<text>') {
      // Le reste de la ligne, tel que saisi (après les mots-clés).
      const re = new RegExp(`^(?:\\S+\\s+){${i}}`)
      args.push(raw.replace(re, ''))
      return { ok: true, args }
    }
    if (w.startsWith('<')) args.push(t)
    else if (!w.startsWith(t.toLowerCase())) return { ok: false, partial: false }
  }
  return toks.length === cmd.words.length ? { ok: true, args } : { ok: false, partial: false }
}

function find(mode: Mode, toks: string[], raw: string): Match {
  const found: { cmd: Cmd; args: string[] }[] = []
  let partial = false
  for (const cmd of COMMANDS) {
    if (!cmd.modes.includes(mode)) continue
    const m = match(cmd, toks, raw)
    if (m.ok) found.push({ cmd, args: m.args })
    else if (m.partial) partial = true
  }
  if (found.length === 1) {
    // Abréviation ambiguë (« s » : shutdown ou switchport ?) : refusée, comme sur un vrai switch.
    const f = found[0]!
    for (let i = 0; i < f.cmd.words.length; i++) {
      const w = f.cmd.words[i]!
      const t = toks[i]?.toLowerCase() ?? ''
      if (w.startsWith('<') || w === t) continue
      const rivals = new Set(
        COMMANDS.filter((c) => c.modes.includes(mode) && f.cmd.words.slice(0, i).every((x, j) => c.words[j] === x))
          .map((c) => c.words[i])
          .filter((x): x is string => !!x && !x.startsWith('<') && x.startsWith(t)),
      )
      if (rivals.size > 1) return { error: `% Ambiguous command:  "${raw}"` }
    }
    return f
  }
  if (found.length > 1) {
    // Préférer la commande dont les mots-clés sont saisis en entier (show vlan / show vlan brief).
    const exact = found.filter((f) => f.cmd.words.every((w, i) => w.startsWith('<') || w === toks[i]?.toLowerCase()))
    if (exact.length === 1) return exact[0]!
    const kw = new Set(found.map((f) => f.cmd.words.filter((w) => !w.startsWith('<')).join(' ')))
    return kw.size === 1 ? found[0]! : { error: `% Ambiguous command:  "${raw}"` }
  }
  return { error: partial ? INCOMPLETE : INVALID }
}

/** Aide sur la forme : commandes disponibles dans le mode courant. */
export function help(ses: CliSession): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const c of COMMANDS) {
    if (!c.modes.includes(ses.mode)) continue
    const syntax = c.words.join(' ')
    if (seen.has(syntax)) continue
    seen.add(syntax)
    out.push(`  ${pad(syntax, 44)} ${c.help}`)
  }
  if (ses.mode !== 'user' && ses.mode !== 'priv') out.push(`  ${pad('do <commande>', 44)} Lancer une commande du mode privilégié (do show vlan brief)`)
  return out
}

/** Exécute une ligne ; renvoie la sortie. Modifie `s` (configuration) et `ses` (mode). */
export function exec(s: SwitchState, ses: CliSession, input: string): string[] {
  const raw = normalize(input)
  if (!raw) return []
  if (raw === '?' || raw.endsWith(' ?')) return help(ses)
  const out: string[] = []
  let toks = raw.split(/\s+/)
  let mode = ses.mode
  let line = raw
  if (toks[0]!.toLowerCase() === 'do' && CONF.includes(mode)) {
    toks = toks.slice(1)
    line = toks.join(' ')
    mode = 'priv'
  }
  let m = find(mode, toks, line)
  // Depuis un sous-mode, les commandes de configuration globale restent accessibles.
  if ('error' in m && (mode === 'vlan' || mode === 'if')) {
    const g = find('config', toks, line)
    if (!('error' in g)) m = g
  }
  if ('error' in m) return [m.error]
  const fake: CliSession = mode === ses.mode ? ses : { ...ses, mode }
  m.cmd.run({ s, ses: fake, args: m.args, out })
  if (fake !== ses && fake.mode !== mode) ses.mode = fake.mode
  return out
}
