<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { REPO_NAME } from '@/data/apps/repo'
import { useClockStore } from '@/stores/clock'
import { useCodeStore } from '@/stores/code'
import { useGameStore } from '@/stores/game'
import Icon from '../../../Icon.vue'
import { stamp } from '../common/format'
import Editor from './Editor.vue'
import Terminal from './Terminal.vue'
import { languageOf } from './highlight'
import { warmUpPhp } from '@/php/runner'
import { useIncidentStore } from '@/stores/incident'

const code = useCodeStore()
const game = useGameStore()
const clock = useClockStore()

const panel = ref<'explorer' | 'search' | 'git'>('explorer')
const showTerminal = ref(true)
const cursor = ref({ line: 1, col: 1 })
const term = ref<InstanceType<typeof Terminal>>()
onMounted(warmUpPhp)

interface Row {
  kind: 'dir' | 'file'
  path: string
  name: string
  depth: number
}
const collapsed = ref<Record<string, boolean>>({})
/** Arborescence du dépôt à plat (dossiers d'abord, puis fichiers), en sautant les dossiers repliés. */
const rows = computed<Row[]>(() => {
  type Node = { dirs: Record<string, Node>; files: string[] }
  const root: Node = { dirs: {}, files: [] }
  for (const f of Object.keys(code.files)) {
    const parts = f.split('/')
    let n = root
    for (const d of parts.slice(0, -1)) n = n.dirs[d] ??= { dirs: {}, files: [] }
    n.files.push(f)
  }
  const out: Row[] = []
  const walk = (n: Node, prefix: string, depth: number) => {
    for (const d of Object.keys(n.dirs).sort()) {
      const path = prefix + d
      out.push({ kind: 'dir', path, name: d, depth })
      if (!collapsed.value[path]) walk(n.dirs[d]!, `${path}/`, depth + 1)
    }
    for (const f of n.files.sort()) out.push({ kind: 'file', path: f, name: baseName(f), depth })
  }
  walk(root, '', 0)
  return out
})
const baseName = (p: string) => p.split('/').pop()!
const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '')

/** Saisie en cours dans l'explorateur : nouveau fichier ou renommage. */
const naming = ref<{ mode: 'new' | 'rename'; from: string; value: string } | null>(null)
const nameError = ref('')
const nameInput = ref<HTMLInputElement[]>()
/** Dossier sélectionné (pour créer un fichier dedans). */
const selectedDir = ref('src')

async function startNaming(mode: 'new' | 'rename', from = '') {
  nameError.value = ''
  const dir = selectedDir.value ? `${selectedDir.value}/` : ''
  naming.value = { mode, from, value: mode === 'new' ? dir : from }
  await nextTick()
  const el = nameInput.value?.[0]
  el?.focus()
  if (el && mode === 'rename') {
    const s = from.lastIndexOf('/') + 1
    const e = from.lastIndexOf('.')
    el.setSelectionRange(s, e > s ? e : from.length)
  }
}
function confirmNaming() {
  const n = naming.value
  if (!n) return
  const err = n.mode === 'new' ? code.create(n.value) : code.rename(n.from, n.value)
  if (err) {
    nameError.value = err
    return
  }
  const dir = dirOf(n.value.trim()).replace(/\/$/, '')
  // Déplier le dossier du fichier créé ou déplacé.
  for (let p = dir; p; p = dirOf(p).replace(/\/$/, '')) collapsed.value[p] = false
  naming.value = null
}
function cancelNaming() {
  naming.value = null
  nameError.value = ''
}
function clickRow(r: Row) {
  if (r.kind === 'dir') {
    selectedDir.value = r.path
    collapsed.value[r.path] = !collapsed.value[r.path]
  } else {
    selectedDir.value = dirOf(r.path).replace(/\/$/, '')
    code.open(r.path)
  }
}
/** Suppression à confirmer (second clic sur la corbeille). */
const pendingDelete = ref<string | null>(null)
function removeFile(path: string) {
  if (pendingDelete.value !== path) {
    pendingDelete.value = path
    return
  }
  pendingDelete.value = null
  code.remove(path)
}
const CHANGE_LABEL = { A: 'ajouté', M: 'modifié', D: 'supprimé' } as const

const query = ref('')
const hits = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (q.length < 2) return []
  const out: { file: string; line: number; text: string }[] = []
  for (const f of Object.keys(code.files).sort())
    code.content(f).split('\n').forEach((t, k) => {
      if (t.toLowerCase().includes(q)) out.push({ file: f, line: k + 1, text: t.trim() })
    })
  return out.slice(0, 80)
})

const message = ref('')
async function commit() {
  // Le dépôt main est sur le serveur Git : pas de commit sans réseau.
  if (!useIncidentStore().requireNetwork()) return
  if (await code.commit(message.value, game.me.name, stamp(clock.minutes))) message.value = ''
}

const LANG_LABEL: Record<string, string> = { php: 'PHP', js: 'JavaScript', json: 'JSON', css: 'CSS', md: 'Markdown', html: 'HTML' }
const fileColor = (p: string) =>
  ({ php: '#8892bf', js: '#e8d44d', json: '#cbcb41', css: '#42a5f5', md: '#519aba', html: '#e44d26' })[languageOf(p)] ?? '#ccc'

async function runTests() {
  showTerminal.value = true
  await nextTick()
  void term.value?.run('composer test')
}
</script>

<template>
  <div class="vscode">
    <div class="title">
      <span class="menu">Fichier&nbsp;&nbsp;Édition&nbsp;&nbsp;Sélection&nbsp;&nbsp;Affichage&nbsp;&nbsp;Exécuter&nbsp;&nbsp;Terminal</span>
      <span class="center">{{ code.active ? baseName(code.active) + ' — ' : '' }}{{ REPO_NAME }} — Visual Studio Code</span>
    </div>
    <div class="body">
      <nav class="activity">
        <button :class="{ on: panel === 'explorer' }" title="Explorateur" @click="panel = 'explorer'"><Icon name="file" :size="22" /></button>
        <button :class="{ on: panel === 'search' }" title="Rechercher" @click="panel = 'search'"><Icon name="search" :size="22" /></button>
        <button :class="{ on: panel === 'git' }" title="Contrôle de code source" @click="panel = 'git'">
          <Icon name="git" :size="22" /><span v-if="code.modified.length" class="badge">{{ code.modified.length }}</span>
        </button>
        <button title="Jouer les recettes de la QA (composer test)" @click="runTests"><Icon name="play" :size="22" /></button>
        <button disabled title="Extensions"><Icon name="blocks" :size="22" /></button>
      </nav>

      <aside class="side">
        <template v-if="panel === 'explorer'">
          <div class="sh">EXPLORATEUR</div>
          <div class="repo">
            <span @click="selectedDir = ''">⌄ {{ REPO_NAME.toUpperCase() }}</span>
            <button class="tool" title="Nouveau fichier (chemin libre, ex. src/Facture.php)" @click="startNaming('new')">+ Fichier</button>
          </div>
          <div v-if="naming?.mode === 'new'" class="naming">
            <input
              ref="nameInput"
              v-model="naming.value"
              class="field"
              placeholder="src/MonFichier.php"
              @keydown.enter="confirmNaming"
              @keydown.esc.stop="cancelNaming"
            />
            <div v-if="nameError" class="err">{{ nameError }}</div>
          </div>
          <template v-for="r in rows" :key="r.kind + r.path">
            <div v-if="naming?.mode === 'rename' && naming.from === r.path" class="naming" :style="{ paddingLeft: 8 + r.depth * 14 + 'px' }">
              <input
                ref="nameInput"
                v-model="naming.value"
                class="field"
                @keydown.enter="confirmNaming"
                @keydown.esc.stop="cancelNaming"
                @blur="!nameError && cancelNaming()"
              />
              <div v-if="nameError" class="err">{{ nameError }}</div>
            </div>
            <div
              v-else
              class="item"
              :class="[r.kind, { on: code.active === r.path, mod: code.changes[r.path] === 'M', added: code.changes[r.path] === 'A', sel: r.kind === 'dir' && selectedDir === r.path }]"
              :style="{ paddingLeft: 10 + r.depth * 14 + 'px' }"
              @click="clickRow(r)"
              @mouseleave="pendingDelete === r.path && (pendingDelete = null)"
            >
              <template v-if="r.kind === 'dir'">{{ collapsed[r.path] ? '›' : '⌄' }} {{ r.name }}</template>
              <template v-else>
                <i :style="{ background: fileColor(r.path) }" />{{ r.name }}
                <span class="acts">
                  <button title="Renommer ou déplacer" @click.stop="startNaming('rename', r.path)">✎</button>
                  <button :class="{ warn: pendingDelete === r.path }" :title="pendingDelete === r.path ? 'Cliquer encore pour supprimer' : 'Supprimer'" @click.stop="removeFile(r.path)">
                    {{ pendingDelete === r.path ? 'Supprimer ?' : '🗑' }}
                  </button>
                </span>
                <span v-if="r.path in code.changes" class="m">{{ code.changes[r.path] }}</span>
              </template>
            </div>
          </template>
        </template>

        <template v-else-if="panel === 'search'">
          <div class="sh">RECHERCHER</div>
          <input v-model="query" class="field" placeholder="Rechercher" />
          <div v-if="query.trim().length >= 2" class="hint">{{ hits.length }} résultat(s)</div>
          <div v-for="(h, k) in hits" :key="k" class="hit" @click="code.open(h.file)">
            <b>{{ baseName(h.file) }}:{{ h.line }}</b> {{ h.text }}
          </div>
        </template>

        <template v-else>
          <div class="sh">CONTRÔLE DE CODE SOURCE</div>
          <textarea v-model="message" class="field" rows="2" placeholder="Message (Ctrl+Entrée pour valider sur « main »)" @keydown.ctrl.enter="commit" />
          <button class="commit" :disabled="!code.modified.length || !message.trim()" @click="commit">✓ Valider</button>
          <div class="hint">Modifications ({{ code.modified.length }})</div>
          <div
            v-for="f in code.modified"
            :key="f"
            class="item file"
            :class="{ mod: code.changes[f] === 'M', gone: code.changes[f] === 'D', added: code.changes[f] === 'A' }"
            :title="`${f} (${CHANGE_LABEL[code.changes[f]!]})`"
            @click="code.open(f)"
          >
            <i :style="{ background: fileColor(f) }" />{{ baseName(f) }} <small>{{ f }}</small>
            <span class="acts"><button title="Annuler les modifications (revenir à main)" @click.stop="code.discard(f)">↶</button></span>
            <span class="m">{{ code.changes[f] }}</span>
          </div>
          <div class="hint">Historique</div>
          <div v-for="c in code.log.slice(0, 6)" :key="c.hash" class="logline">
            <span>{{ c.message }}</span><small>{{ c.author }} · {{ c.at }}</small>
          </div>
        </template>
      </aside>

      <section class="work">
        <div class="tabs">
          <div v-for="t in code.openTabs" :key="t" class="tab" :class="{ on: code.active === t }" @click="code.active = t">
            <i :style="{ background: fileColor(t) }" />{{ baseName(t) }}
            <span class="close" :class="{ dirty: t in code.dirty }" @click.stop="code.close(t)" />
          </div>
        </div>
        <div v-if="code.active" class="crumbs">{{ code.active.split('/').join(' › ') }}</div>
        <Editor v-if="code.active" :key="code.active" :path="code.active" @cursor="(l, c) => (cursor = { line: l, col: c })" />
        <div v-else class="welcome">
          <Icon name="code" :size="80" />
          <p>Ouvrez un fichier dans l'explorateur.</p>
          <p class="dim">Ctrl+S : enregistrer · ▶ : lancer les tests</p>
        </div>
        <div v-if="showTerminal" class="termpanel">
          <div class="ptabs"><span>PROBLÈMES</span><span>SORTIE</span><span class="on">TERMINAL</span><span class="x" @click="showTerminal = false">✕</span></div>
          <Terminal ref="term" />
        </div>
      </section>
    </div>
    <footer class="status">
      <span class="branch"><Icon name="git" :size="13" />main{{ code.modified.length ? '*' : '' }}</span>
      <span>⊗ 0 ⚠ 0</span>
      <span class="spacer" />
      <span v-if="code.active">Ln {{ cursor.line }}, Col {{ cursor.col }}</span>
      <span>Espaces : 2</span>
      <span>UTF-8</span>
      <span v-if="code.active">{{ LANG_LABEL[languageOf(code.active)] }}</span>
      <span class="toggle" @click="showTerminal = !showTerminal">Terminal</span>
    </footer>
  </div>
</template>

<style scoped>
.vscode {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #1f1f1f;
  color: #cccccc;
  font-family: 'Segoe UI', system-ui, sans-serif;
  font-size: 13px;
}
.title {
  height: 30px;
  background: #181818;
  border-bottom: 1px solid #2b2b2b;
  display: flex;
  align-items: center;
  padding: 0 10px;
  font-size: 12px;
  position: relative;
  flex: none;
}
.menu {
  color: #9d9d9d;
}
.center {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  color: #9d9d9d;
}
.body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.activity {
  width: 48px;
  background: #181818;
  border-right: 1px solid #2b2b2b;
  display: flex;
  flex-direction: column;
  flex: none;
}
.activity button {
  height: 48px;
  border: none;
  background: none;
  color: #868686;
  cursor: pointer;
  position: relative;
  display: grid;
  place-items: center;
  border-left: 2px solid transparent;
}
.activity button:hover:not(:disabled) {
  color: #d7d7d7;
}
.activity button.on {
  color: #fff;
  border-left-color: #0078d4;
}
.activity button:disabled {
  opacity: 0.4;
  cursor: default;
}
.badge {
  position: absolute;
  right: 7px;
  bottom: 8px;
  background: #0078d4;
  color: #fff;
  border-radius: 8px;
  font-size: 9px;
  padding: 0 4px;
  line-height: 14px;
}
.side {
  width: 240px;
  background: #181818;
  border-right: 1px solid #2b2b2b;
  overflow: auto;
  flex: none;
  padding-bottom: 10px;
}
.sh {
  font-size: 11px;
  padding: 10px 12px 8px 20px;
  color: #cccccc;
}
.repo {
  font-weight: 700;
  font-size: 11px;
  padding: 3px 8px;
  display: flex;
  align-items: center;
  cursor: pointer;
}
.tool {
  margin-left: auto;
  background: none;
  border: 1px solid #3c3c3c;
  color: #cccccc;
  font: inherit;
  font-weight: 400;
  padding: 1px 6px;
  border-radius: 2px;
  cursor: pointer;
}
.tool:hover {
  background: #2a2d2e;
}
.naming {
  padding: 2px 8px 2px 10px;
}
.naming .field {
  margin: 0;
  box-sizing: border-box;
  width: 100%;
}
.err {
  margin-top: 3px;
  padding: 4px 6px;
  background: #5a1d1d;
  border: 1px solid #be1100;
  font-size: 11px;
  white-space: normal;
}
.item {
  padding: 2px 8px 2px 18px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.item.sel {
  background: #2a2d2e;
}
.item.mod {
  color: #e2c08d;
}
.item.gone {
  color: #c74e39;
  text-decoration: line-through;
}
.item.added {
  color: #73c991;
}
.acts {
  margin-left: auto;
  display: none;
  gap: 2px;
}
.item:hover .acts + .m {
  margin-left: 4px;
}
.item:hover .acts {
  display: flex;
}
.acts button {
  background: none;
  border: none;
  color: #cccccc;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  padding: 0 3px;
  border-radius: 3px;
}
.acts button:hover {
  background: #3c3c3c;
}
.acts button.warn {
  background: #be1100;
  color: #fff;
}
.item:hover {
  background: #2a2d2e;
}
.item.on {
  background: #37373d;
}
.item i,
.tab i {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex: none;
}
.item small {
  color: #8b949e;
  overflow: hidden;
  text-overflow: ellipsis;
}
.m {
  margin-left: auto;
  font-size: 11px;
}
.field {
  margin: 0 12px 8px 20px;
  width: calc(100% - 32px);
  box-sizing: border-box;
  background: #313131;
  border: 1px solid #3c3c3c;
  color: #cccccc;
  font: inherit;
  padding: 4px 6px;
  border-radius: 2px;
  resize: vertical;
}
.field:focus {
  outline: 1px solid #0078d4;
}
.commit {
  margin: 0 12px 10px 20px;
  width: calc(100% - 32px);
  background: #0078d4;
  color: #fff;
  border: none;
  border-radius: 2px;
  padding: 5px;
  font: inherit;
  cursor: pointer;
}
.commit:disabled {
  opacity: 0.45;
  cursor: default;
}
.hint {
  font-size: 11px;
  color: #8b949e;
  padding: 6px 12px 4px 20px;
  text-transform: uppercase;
}
.hit {
  padding: 3px 12px 3px 20px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
}
.hit:hover {
  background: #2a2d2e;
}
.hit b {
  color: #e2c08d;
  font-weight: 400;
}
.logline {
  padding: 3px 12px 3px 20px;
  display: flex;
  flex-direction: column;
  font-size: 12px;
}
.logline small {
  color: #8b949e;
}
.work {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.tabs {
  height: 35px;
  display: flex;
  background: #181818;
  border-bottom: 1px solid #2b2b2b;
  overflow-x: auto;
  flex: none;
}
.tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px 0 12px;
  border-right: 1px solid #2b2b2b;
  cursor: pointer;
  color: #9d9d9d;
  white-space: nowrap;
}
.tab.on {
  background: #1f1f1f;
  color: #fff;
  box-shadow: inset 0 1px 0 #0078d4;
}
.close {
  width: 18px;
  height: 18px;
  border-radius: 4px;
  display: grid;
  place-items: center;
}
.close::after {
  content: '✕';
  font-size: 11px;
  visibility: hidden;
}
.tab:hover .close::after,
.tab.on .close::after {
  visibility: visible;
}
.close.dirty::after {
  content: '●';
  visibility: visible;
}
.close:hover {
  background: #3c3c3c;
}
.close.dirty:hover::after {
  content: '✕';
}
.crumbs {
  padding: 3px 16px;
  font-size: 12px;
  color: #9d9d9d;
  flex: none;
}
.welcome {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #3c3c3c;
  gap: 8px;
}
.welcome p {
  color: #8b949e;
}
.dim {
  font-size: 12px;
}
.termpanel {
  height: 34%;
  min-height: 120px;
  border-top: 1px solid #2b2b2b;
  display: flex;
  flex-direction: column;
  flex: none;
}
.ptabs {
  display: flex;
  gap: 18px;
  padding: 6px 14px;
  font-size: 11px;
  color: #8b949e;
}
.ptabs .on {
  color: #e7e7e7;
  box-shadow: inset 0 -1px 0 #e7e7e7;
}
.ptabs .x {
  margin-left: auto;
  cursor: pointer;
}
.termpanel :deep(.term) {
  flex: 1;
  height: auto;
}
.status {
  height: 22px;
  background: #181818;
  border-top: 1px solid #2b2b2b;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 10px;
  font-size: 12px;
  color: #9d9d9d;
  flex: none;
}
.branch {
  display: flex;
  align-items: center;
  gap: 4px;
}
.spacer {
  flex: 1;
}
.toggle {
  cursor: pointer;
}
</style>
