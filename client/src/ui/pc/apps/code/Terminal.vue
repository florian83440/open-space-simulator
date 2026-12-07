<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { REPO_NAME } from '@/data/apps/repo'
import { phpunitReport } from '@/logic/phpunit'
import { lint, runSnippet } from '@/php/harness'
import { getPhp } from '@/php/active'
import { useCodeStore } from '@/stores/code'
import { useGameStore } from '@/stores/game'
import { useProjectStore } from '@/stores/project'

const code = useCodeStore()
const game = useGameStore()
const project = useProjectStore()

interface Line {
  text: string
  cls?: string
}
const PROMPT = `PS C:\\dev\\${REPO_NAME}>`
const lines = ref<Line[]>([{ text: 'Terminal PowerShell — tapez « help » pour la liste des commandes.', cls: 'dim' }])
const input = ref('')
const busy = ref(false)
const history: string[] = []
let hIdx = 0
const box = ref<HTMLElement>()
const field = ref<HTMLInputElement>()

const print = (text: string, cls?: string) => lines.value.push({ text, cls })
const scroll = () => nextTick(() => box.value && (box.value.scrollTop = box.value.scrollHeight))

/** Comme un vrai terminal, on travaille sur les fichiers enregistrés (pas les brouillons). */
function unsavedWarning() {
  const n = Object.keys(code.dirty).length
  if (n) print(` (${n} fichier${n > 1 ? 's' : ''} non enregistré${n > 1 ? 's' : ''} : Ctrl+S pour enregistrer)`, 'warn')
}

async function busyDo<T>(fn: () => Promise<T>): Promise<T> {
  busy.value = true
  try {
    return await fn()
  } finally {
    busy.value = false
  }
}

async function composerTest() {
  print('> phpunit tests', 'dim')
  const runs = await busyDo(() => project.runRecettes(code.files))
  for (const l of phpunitReport(runs).lines) print(l.text, l.cls)
  unsavedWarning()
}

const unquote = (s: string) => s.replace(/^(["'])([\s\S]*)\1$/, '$2')
const norm = (f: string) => f.replace(/^\.\//, '').replace(/\\/g, '/')

async function php(rest: string) {
  if (rest === '-v' || rest === '--version') {
    print('PHP 8.3.37 (cli) (NTS)')
    print('Copyright (c) The PHP Group')
    return
  }
  if (rest.startsWith('-l')) {
    const f = norm(rest.slice(2).trim())
    if (!(f in code.files)) return print(`Could not open input file: ${f}`, 'err')
    const err = await busyDo(() => lint(getPhp(), code.files, f))
    print(err ? `PHP ${err} in ${f}` : `No syntax errors detected in ${f}`, err ? 'err' : 'ok')
    unsavedWarning()
    return
  }
  let snippet: string
  if (rest.startsWith('-r')) snippet = unquote(rest.slice(2).trim())
  else if (rest) {
    const f = norm(rest)
    if (!(f in code.files)) return print(`Could not open input file: ${f}`, 'err')
    snippet = `require_once ${JSON.stringify(f)};`
  } else return print('Usage : php -r "<code>" | php -l <fichier> | php <fichier>', 'err')
  const r = await busyDo(() => runSnippet(getPhp(), code.files, snippet))
  for (const l of r.output.replace(/\n$/, '').split('\n')) if (r.output) print(l)
  if (r.error) print(`PHP ${r.error}`, 'err')
  unsavedWarning()
}

async function run(raw: string) {
  const cmd = raw.trim()
  print(`${PROMPT} ${cmd}`, 'cmd')
  if (cmd) history.push(cmd)
  hIdx = history.length
  const [name, ...args] = cmd.split(/\s+/)
  switch (name) {
    case '':
      break
    case 'help':
      print('Commandes : ls, cat <fichier>, ni <fichier>, mv <ancien> <nouveau>, rm <fichier>, pwd, whoami, git status, git log, clear')
      print('PHP : php -v, php -l <fichier>, php -r "<code>", php <fichier>, composer test')
      break
    case 'clear':
    case 'cls':
      lines.value = []
      break
    case 'pwd':
      print(`C:\\dev\\${REPO_NAME}`)
      break
    case 'whoami':
      print(`techcorp\\${game.me.email.split('@')[0]}`)
      break
    case 'ls':
    case 'dir':
      for (const f of Object.keys(code.files).sort()) print(f)
      break
    case 'cat':
    case 'type': {
      const f = args[0]?.replace(/^\.\//, '').replace(/\\/g, '/')
      if (!f || !(f in code.files)) print(`cat : fichier introuvable « ${args[0] ?? ''} »`, 'err')
      else code.files[f]!.split('\n').forEach((l) => print(l))
      break
    }
    case 'ni':
    case 'touch':
    case 'New-Item': {
      const f = norm(args.find((a) => !a.startsWith('-')) ?? '')
      const err = code.create(f)
      print(err ?? `Fichier créé : ${f}`, err ? 'err' : 'ok')
      break
    }
    case 'mv':
    case 'move':
    case 'ren': {
      const [from, to] = [norm(args[0] ?? ''), norm(args[1] ?? '')]
      const err = !to ? 'Usage : mv <ancien> <nouveau>' : !(from in code.files) ? `mv : fichier introuvable « ${args[0]} »` : code.rename(from, to)
      if (err) print(err, 'err')
      break
    }
    case 'rm':
    case 'del': {
      const f = norm(args[0] ?? '')
      if (!(f in code.files)) print(`rm : fichier introuvable « ${args[0] ?? ''} »`, 'err')
      else code.remove(f)
      break
    }
    case 'git':
      if (args[0] === 'status') {
        print('Sur la branche main')
        if (!code.modified.length) print('rien à valider, la copie de travail est propre')
        else {
          print('Modifications qui ne seront pas validées :')
          const label = { A: 'nouveau fichier', M: 'modifié', D: 'supprimé' } as const
          code.modified.forEach((f) => print(`        ${label[code.changes[f]!]} :  ${f}`, 'err'))
        }
      } else if (args[0] === 'log') {
        code.log.forEach((c) => {
          print(`commit ${c.hash}`, 'warn')
          print(`Author: ${c.author}    Date: ${c.at}`)
          print(`    ${c.message}`)
        })
      } else print('Utilisez le panneau « Contrôle de code source » pour valider. Commandes : git status, git log')
      break
    case 'composer':
      if (args[0] === 'test' || (args[0] === 'run' && args[1] === 'test')) await composerTest()
      else if (args[0] === 'install') print('Nothing to install, update or remove', 'dim')
      else print(`composer ${args.join(' ')} : commande non disponible sur ce poste (essayez composer test)`, 'err')
      break
    case 'phpunit':
      await composerTest()
      break
    case 'php':
      await php(cmd.slice(3).trim())
      break
    case 'npm':
      print('Ce dépôt est un projet PHP : utilisez composer test.', 'err')
      break
    default:
      print(`${name} : le terme « ${name} » n'est pas reconnu comme nom de commande.`, 'err')
  }
  scroll()
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Enter' && !busy.value) {
    const v = input.value
    input.value = ''
    void run(v)
  } else if (e.key === 'ArrowUp' && history.length) {
    hIdx = Math.max(0, hIdx - 1)
    input.value = history[hIdx]!
    e.preventDefault()
  } else if (e.key === 'ArrowDown') {
    hIdx = Math.min(history.length, hIdx + 1)
    input.value = history[hIdx] ?? ''
    e.preventDefault()
  }
}

defineExpose({ run })
</script>

<template>
  <div ref="box" class="term" @click="field?.focus()">
    <div v-for="(l, k) in lines" :key="k" :class="l.cls">{{ l.text || ' ' }}</div>
    <div class="line">
      <span class="cmd">{{ PROMPT }}</span>
      <input ref="field" v-model="input" spellcheck="false" :disabled="busy" @keydown="onKey" />
    </div>
  </div>
</template>

<style scoped>
.term {
  height: 100%;
  overflow: auto;
  padding: 6px 14px;
  font-family: Consolas, 'Cascadia Code', monospace;
  font-size: 12.5px;
  line-height: 18px;
  color: #cccccc;
  white-space: pre-wrap;
  cursor: text;
}
.cmd {
  color: #e5e5e5;
}
.dim {
  color: #8b949e;
}
.ok {
  color: #3fb950;
}
.err {
  color: #f85149;
}
.warn {
  color: #d29922;
}
.line {
  display: flex;
  gap: 8px;
}
input {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  color: #e5e5e5;
  font: inherit;
}
</style>
