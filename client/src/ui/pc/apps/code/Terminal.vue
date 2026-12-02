<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { REPO_NAME } from '@/data/apps/repo'
import { personForRole } from '@/data/people'
import { runCartTestsIsolated } from '@/logic/cartTests'
import { useCodeStore } from '@/stores/code'
import { useGameStore } from '@/stores/game'

const code = useCodeStore()
const game = useGameStore()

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

async function npmTest() {
  print('')
  print(`> ${REPO_NAME}@1.11.0 test`)
  print('> vitest run')
  print('')
  busy.value = true
  const results = await runCartTestsIsolated(code.content('src/cart.js'))
  busy.value = false
  const failed = results.filter((r) => !r.ok)
  print(` ${failed.length ? 'FAIL' : 'PASS'}  tests/cart.test.js`, failed.length ? 'err' : 'ok')
  for (const r of results) print(`   ${r.ok ? '✓' : '×'} ${r.name}`, r.ok ? 'ok' : 'err')
  for (const r of failed) {
    print('')
    print(` FAIL  ${r.name}`, 'err')
    print(` ${r.message}`, 'err')
  }
  print('')
  print(
    ` Tests  ${failed.length ? `${failed.length} failed | ` : ''}${results.length - failed.length} passed (${results.length})`,
    failed.length ? 'err' : 'ok',
  )
  if (Object.keys(code.dirty).includes('src/cart.js')) print(' (src/cart.js non enregistré : Ctrl+S pour enregistrer)', 'dim')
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
      print('Commandes : ls, cat <fichier>, pwd, whoami, git status, git log, npm test, clear')
      break
    case 'clear':
    case 'cls':
      lines.value = []
      break
    case 'pwd':
      print(`C:\\dev\\${REPO_NAME}`)
      break
    case 'whoami':
      print(`techcorp\\${personForRole(game.roleId).email.split('@')[0]}`)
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
    case 'git':
      if (args[0] === 'status') {
        print('Sur la branche main')
        if (!code.modified.length) print('rien à valider, la copie de travail est propre')
        else {
          print('Modifications qui ne seront pas validées :')
          code.modified.forEach((f) => print(`        modifié :         ${f}`, 'err'))
        }
      } else if (args[0] === 'log') {
        code.log.forEach((c) => {
          print(`commit ${c.hash}`, 'warn')
          print(`Author: ${c.author}    Date: ${c.at}`)
          print(`    ${c.message}`)
        })
      } else print('Utilisez le panneau « Contrôle de code source » pour valider. Commandes : git status, git log')
      break
    case 'npm':
      if (args[0] === 'test' || (args[0] === 'run' && args[1] === 'test')) await npmTest()
      else print(`npm ${args.join(' ')} : commande non disponible dans ce poste (essayez npm test)`, 'err')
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
