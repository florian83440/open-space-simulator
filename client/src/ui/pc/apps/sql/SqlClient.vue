<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { TABLES } from '@/data/project/database'
import { POINTS } from '@/logic/project'
import { isSelectOnly, sqlFile, type SqlResult } from '@/logic/sql'
import { warmUpPhp } from '@/php/runner'
import { useGameStore } from '@/stores/game'
import { useProjectStore } from '@/stores/project'

// Client SQL façon outil d'administration de base (sans marque) : explorateur des tables, éditeur,
// grille de résultats sur la base de développement, et publication de la requête d'un lot.

const project = useProjectStore()
const game = useGameStore()
onMounted(warmUpPhp)

const FREE = '__libre'
const isDba = computed(() => game.roleId === 'dba')
const lots = computed(() => project.lots.filter((l) => l.sql && game.concernsMe(l.team) && project.canQuery(l.id)))
const tab = ref<string>(lots.value[0]?.id ?? FREE)
watch(lots, (l) => {
  if (tab.value !== FREE && !l.some((x) => x.id === tab.value)) tab.value = l[0]?.id ?? FREE
})
const lot = computed(() => (tab.value === FREE ? null : project.byId(tab.value)))
const published = computed(() => (lot.value ? project.sqlPublished[lot.value.id] : undefined))

const drafts = project.sqlDrafts
const freeQuery = ref('SELECT * FROM client;')
const query = computed({
  get: () => (lot.value ? (drafts[lot.value.id] ?? '') : freeQuery.value),
  set: (v: string) => (lot.value ? (drafts[lot.value.id] = v) : (freeQuery.value = v)),
})
const freeResult = ref<SqlResult | null>(null)
const result = computed(() => (lot.value ? project.sqlRuns[lot.value.id] : freeResult.value) ?? null)
const msg = ref('')
const openTable = ref<string | null>('client')

async function run() {
  if (project.sqlBusy) return
  msg.value = ''
  const r = await project.runSql(query.value, lot.value?.id)
  if (!lot.value) freeResult.value = r
}
async function publish() {
  if (!lot.value) return
  const p = await project.publishSql(lot.value.id)
  msg.value = p ? `Requête versionnée dans ${sqlFile(lot.value.key)}.` : 'Publication impossible.'
}
function peek(table: string) {
  query.value = `SELECT * FROM ${table} LIMIT 20;`
  void run()
}
function onKey(e: KeyboardEvent) {
  e.stopPropagation()
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault()
    void run()
  } else if (e.key === 'Tab') {
    e.preventDefault()
    const t = e.target as HTMLTextAreaElement
    const [a, b] = [t.selectionStart, t.selectionEnd]
    query.value = query.value.slice(0, a) + '  ' + query.value.slice(b)
    requestAnimationFrame(() => t.setSelectionRange(a + 2, a + 2))
  }
}
const publishBlocker = computed(() => {
  if (!lot.value) return ''
  if (!isDba.value) return 'Seul le DBA de l’équipe publie les requêtes.'
  if (!isSelectOnly(query.value)) return 'On publie une seule requête de lecture (SELECT ou WITH … SELECT).'
  return ''
})
const cell = (v: unknown) => (v === null ? 'NULL' : String(v))
</script>

<template>
  <div class="sq">
    <aside class="side">
      <div class="lh">Requêtes des lots</div>
      <div v-if="!lots.length" class="none">Aucun besoin de données pour l’instant (il arrive avec la spec).</div>
      <div v-for="l in lots" :key="l.id" class="item" :class="{ on: tab === l.id }" @click="tab = l.id">
        <b>{{ l.key }}</b> {{ l.titre }}
        <small>{{ project.sqlPublished[l.id] ? 'Publiée' : 'À écrire' }} · {{ project.stageInfo(project.stages[l.id]!).label }}</small>
      </div>
      <div class="item" :class="{ on: tab === FREE }" @click="tab = FREE"><b>Brouillon libre</b><small>Essais sur la base de dev</small></div>

      <div class="lh">Base techshop_dev</div>
      <div v-for="t in TABLES" :key="t.name" class="table">
        <div class="tn" @click="openTable = openTable === t.name ? null : t.name">
          <span>{{ openTable === t.name ? '▾' : '▸' }}</span> {{ t.name }}
          <button title="Voir le contenu" @click.stop="peek(t.name)">aperçu</button>
        </div>
        <ul v-if="openTable === t.name">
          <li v-for="c in t.columns" :key="c[0]">
            <code>{{ c[0] }}</code> <i>{{ c[1] }}</i><small v-if="c[2]"> — {{ c[2] }}</small>
          </li>
        </ul>
      </div>
    </aside>

    <section class="main">
      <div v-if="lot" class="need">
        <h2>{{ lot.key }} — {{ lot.titre }}</h2>
        <p>{{ lot.sql!.besoin }}</p>
        <p v-if="lot.sql!.usage" class="usage"><b>Utilisée par</b> {{ lot.sql!.usage }}</p>
        <p class="cols">Colonnes attendues, dans cet ordre : <code v-for="c in lot.sql!.colonnes" :key="c">{{ c }}</code></p>
        <p class="usage">Le lot ne part pas en production sans ta requête. Une fois publiée, le pipeline l’exécute à chaque commit (job <code>requetes-sql</code>) : en erreur ou hors contrat de colonnes, il passe au rouge.</p>
      </div>
      <div v-else class="need">
        <h2>Brouillon libre</h2>
        <p>Chaque exécution repart d’une copie neuve de la base de développement : tu peux tout essayer, rien n’est conservé.</p>
      </div>

      <textarea
        v-model="query"
        class="editor"
        spellcheck="false"
        placeholder="SELECT … FROM … WHERE …"
        :readonly="!!lot && !isDba"
        @keydown="onKey"
      ></textarea>

      <div class="actions">
        <button :disabled="project.sqlBusy || !query.trim()" @click="run">{{ project.sqlBusy ? 'Exécution…' : 'Exécuter (Ctrl+Entrée)' }}</button>
        <button v-if="lot" class="primary" :disabled="project.sqlBusy || !!publishBlocker" @click="publish">
          {{ published ? 'Republier la requête' : 'Publier la requête' }}
        </button>
        <span v-if="lot && publishBlocker" class="muted">{{ publishBlocker }}</span>
      </div>

      <div v-if="published" class="pub">
        Requête publiée ({{ sqlFile(lot!.key) }}) — conformité aux données : <b>{{ Math.round(published.score * 100) }} %</b>
        <span class="muted">(+{{ Math.round(POINTS.sql * published.score) }} pts à la 1ʳᵉ publication)</span>
      </div>
      <p v-if="msg" class="msg">{{ msg }}</p>

      <div v-if="result" class="result">
        <div v-if="!result.ok" class="err">Erreur : {{ result.error }}</div>
        <div v-else-if="!result.cols.length" class="info">{{ result.changes ?? 0 }} ligne(s) modifiée(s) — sur une copie de la base, oubliée après l’essai.</div>
        <template v-else>
          <div class="info">{{ result.rows.length }} ligne(s){{ result.rows.length >= 500 ? ' (affichage limité à 500)' : '' }}</div>
          <div class="grid">
            <table>
              <thead><tr><th v-for="(c, i) in result.cols" :key="i">{{ c }}</th></tr></thead>
              <tbody>
                <tr v-for="(r, i) in result.rows" :key="i">
                  <td v-for="(v, j) in r" :key="j" :class="{ null: v === null, num: typeof v === 'number' }">{{ cell(v) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sq {
  flex: 1;
  display: flex;
  min-height: 0;
  background: #f8f9fa;
}
.side {
  width: 250px;
  flex: none;
  border-right: 1px solid #e9ecef;
  background: #fff;
  overflow: auto;
}
.lh {
  padding: 10px 12px 6px;
  font-weight: 700;
  font-size: 0.72rem;
  text-transform: uppercase;
  color: #868e96;
}
.none {
  padding: 0 12px 6px;
  color: #868e96;
}
.item {
  padding: 7px 12px;
  border-bottom: 1px solid #f1f3f5;
  cursor: pointer;
}
.item.on {
  background: #f3f0ff;
  border-left: 3px solid #5f3dc4;
}
.item small {
  display: block;
  color: #868e96;
}
.table .tn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  cursor: pointer;
  font-family: Consolas, monospace;
}
.tn button {
  margin-left: auto;
  font: inherit;
  font-size: 0.68rem;
  border: 1px solid #dee2e6;
  background: #fff;
  cursor: pointer;
}
.table ul {
  margin: 0 0 6px;
  padding: 0 12px 0 30px;
  list-style: none;
  font-size: 0.74rem;
}
.table i {
  color: #868e96;
}
.table small {
  color: #868e96;
}
.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 12px 16px;
  overflow: auto;
  gap: 8px;
}
.need h2 {
  margin: 0 0 4px;
  font-size: 1rem;
}
.need p {
  margin: 0 0 4px;
}
.usage {
  color: #495057;
}
.cols code {
  margin-right: 4px;
}
code {
  background: #f1f3f5;
  padding: 1px 4px;
  font-size: 0.76rem;
}
.editor {
  min-height: 130px;
  resize: vertical;
  font-family: Consolas, 'Courier New', monospace;
  font-size: 0.82rem;
  background: #1e1e1e;
  color: #d4d4d4;
  border: 1px solid #343a40;
  padding: 10px;
  tab-size: 2;
}
.actions {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.actions button {
  font: inherit;
  padding: 6px 12px;
  border: 1px solid #ced4da;
  background: #fff;
  cursor: pointer;
}
.actions button.primary {
  background: #5f3dc4;
  border-color: #5f3dc4;
  color: #fff;
  font-weight: 700;
}
.actions button:disabled {
  opacity: 0.45;
  cursor: default;
}
.pub {
  background: #f3f0ff;
  border: 1px solid #d0bfff;
  padding: 6px 10px;
}
.msg {
  margin: 0;
  color: #5f3dc4;
}
.muted {
  color: #868e96;
}
.err {
  color: #c92a2a;
  background: #fff5f5;
  border: 1px solid #ffc9c9;
  padding: 6px 10px;
  font-family: Consolas, monospace;
  font-size: 0.78rem;
}
.info {
  color: #495057;
  margin-bottom: 4px;
}
.grid {
  overflow: auto;
  max-height: 320px;
  border: 1px solid #dee2e6;
  background: #fff;
}
table {
  border-collapse: collapse;
  font-family: Consolas, monospace;
  font-size: 0.76rem;
  min-width: 100%;
}
th,
td {
  border: 1px solid #e9ecef;
  padding: 3px 8px;
  text-align: left;
  white-space: nowrap;
}
th {
  background: #f1f3f5;
  position: sticky;
  top: 0;
}
td.num {
  text-align: right;
}
td.null {
  color: #adb5bd;
  font-style: italic;
}
</style>
