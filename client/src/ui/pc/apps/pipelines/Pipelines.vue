<script setup lang="ts">
import { computed, ref } from 'vue'
import { fmtDuration, pipelineDuration, STAGES, type JobStatus, type JobView, type PipelineStatus } from '@/logic/pipelines'
import { usePipelinesStore, type EnvId } from '@/stores/pipelines'
import Icon from '../../../Icon.vue'

const ci = usePipelinesStore()
type Tab = 'pipelines' | 'environnements'
const tab = ref<Tab>('pipelines')
const openId = ref<number | null>(null)
const jobName = ref<string | null>(null)
const busy = ref(false)

const open = computed(() => (openId.value != null ? ci.find(openId.value) : undefined))
const openViews = computed(() => (open.value ? ci.views(open.value) : []))
const job = computed(() => openViews.value.find((v) => v.def.name === jobName.value) ?? null)

const ST: Record<JobStatus | PipelineStatus, { label: string; color: string; glyph: string }> = {
  succes: { label: 'Réussi', color: '#2f9e44', glyph: '✓' },
  echec: { label: 'Échec', color: '#e03131', glyph: '✕' },
  'en-cours': { label: 'En cours', color: '#1971c2', glyph: '◔' },
  'en-attente': { label: 'En attente', color: '#868e96', glyph: '…' },
  manuel: { label: 'Action manuelle', color: '#7048e8', glyph: '▶' },
  ignore: { label: 'Ignoré', color: '#adb5bd', glyph: '–' },
}

function stageStatus(views: JobView[], stage: string): JobStatus | null {
  const s = views.filter((v) => v.def.stage === stage)
  if (!s.length) return null
  for (const k of ['echec', 'en-cours', 'manuel', 'en-attente', 'ignore'] as const) if (s.some((v) => v.status === k)) return k
  return 'succes'
}

function show(id: number) {
  openId.value = id
  const v = ci.views(ci.find(id)!)
  jobName.value = (v.find((x) => x.status === 'echec' || x.status === 'en-cours') ?? v[0])?.def.name ?? null
}
async function runNew() {
  busy.value = true
  const id = await ci.run('main')
  busy.value = false
  show(id)
}
async function retry(id: number) {
  busy.value = true
  const nid = await ci.retry(id)
  busy.value = false
  if (nid) show(nid)
}

const ENVS: { id: EnvId; label: string; url: string }[] = [
  { id: 'recette', label: 'Recette', url: 'https://recette.techshop.local' },
  { id: 'production', label: 'Production', url: 'https://www.techshop.local' },
]
const history = (env: EnvId) => [...ci.deployments].filter((d) => d.env === env).reverse()
</script>

<template>
  <div class="ci">
    <aside class="nav">
      <div class="proj"><span class="logo">T</span><div><b>techshop</b><small>techcorp / web</small></div></div>
      <button :class="{ on: tab === 'pipelines' }" @click="tab = 'pipelines'; openId = null"><Icon name="git" :size="15" />Pipelines</button>
      <button :class="{ on: tab === 'environnements' }" @click="tab = 'environnements'"><Icon name="server" :size="15" />Environnements</button>
      <span class="spacer" />
      <small class="hint">Chaque commit sur <code>main</code> lance un pipeline. La production se déclenche à la main{{ ci.canDeployProd ? '' : ' (DevOps uniquement)' }}.</small>
    </aside>

    <main class="main">
      <!-- Liste des pipelines -->
      <template v-if="tab === 'pipelines' && !open">
        <div class="head">
          <h2>Pipelines</h2>
          <span class="spacer" />
          <button class="primary" :disabled="busy" @click="runNew">Exécuter un pipeline sur main</button>
        </div>
        <table>
          <thead><tr><th>Statut</th><th>Pipeline</th><th>Commit</th><th>Étapes</th><th>Durée</th></tr></thead>
          <tbody>
            <tr v-for="p in ci.pipelines" :key="p.id" class="row" :data-id="p.id" @click="show(p.id)">
              <td>
                <span class="badge" :style="{ '--c': ST[ci.status(p)].color }">{{ ST[ci.status(p)].glyph }} {{ ST[ci.status(p)].label }}</span>
              </td>
              <td><b>#{{ p.id }}</b><small>{{ p.ref }} · {{ p.at }} · {{ p.by }}</small></td>
              <td><code>{{ p.commit.hash }}</code> {{ p.commit.message }}</td>
              <td class="dots">
                <template v-for="s in STAGES" :key="s.id">
                  <i v-if="stageStatus(ci.views(p), s.id)" :title="`${s.label} : ${ST[stageStatus(ci.views(p), s.id)!].label}`"
                    :style="{ '--c': ST[stageStatus(ci.views(p), s.id)!].color }">{{ ST[stageStatus(ci.views(p), s.id)!].glyph }}</i>
                </template>
              </td>
              <td class="dim">{{ fmtDuration(pipelineDuration(ci.views(p))) }}</td>
            </tr>
          </tbody>
        </table>
      </template>

      <!-- Détail d'un pipeline -->
      <template v-else-if="tab === 'pipelines' && open">
        <div class="head">
          <button class="link" @click="openId = null">← Pipelines</button>
          <h2>Pipeline #{{ open.id }}</h2>
          <span class="badge" :style="{ '--c': ST[ci.status(open)].color }">{{ ST[ci.status(open)].glyph }} {{ ST[ci.status(open)].label }}</span>
          <span class="spacer" />
          <button v-if="ci.status(open) === 'echec'" class="primary" :disabled="busy" @click="retry(open.id)">Relancer</button>
        </div>
        <p class="meta"><code>{{ open.commit.hash }}</code> {{ open.commit.message }} — {{ open.commit.author }} · branche <b>{{ open.ref }}</b> · lancé {{ open.at }} par {{ open.by }}</p>
        <div class="graph">
          <div v-for="s in STAGES.filter((x) => openViews.some((v) => v.def.stage === x.id))" :key="s.id" class="stage">
            <h4>{{ s.label }}</h4>
            <div v-for="v in openViews.filter((x) => x.def.stage === s.id)" :key="v.def.name" class="job"
              :class="{ sel: jobName === v.def.name }" :data-job="v.def.name" @click="jobName = v.def.name">
              <span class="st" :style="{ '--c': ST[v.status].color }">{{ ST[v.status].glyph }}</span>
              <span class="jn">{{ v.def.name }}</span>
              <button v-if="v.status === 'manuel'" class="play" :disabled="!ci.canDeployProd"
                :title="ci.canDeployProd ? 'Déclencher la mise en production' : 'Réservé au DevOps'" @click.stop="ci.deployProd(open.id)">▶</button>
              <div v-if="v.status === 'en-cours'" class="bar"><i :style="{ width: `${(v.elapsed / v.def.duration) * 100}%` }" /></div>
            </div>
          </div>
        </div>
        <div v-if="job" class="logwrap">
          <div class="loghead">
            <b>{{ job.def.name }}</b><span class="dim">{{ ST[job.status].label }} · {{ fmtDuration(job.elapsed) }}</span>
          </div>
          <pre class="log"><span v-for="(l, k) in job.log" :key="k" :class="{ bad: l.includes('✖') || l.includes('×') || l.includes('Error'), good: l.includes('✔') || l.includes('✓') }">{{ l }}
</span><span v-if="job.status === 'en-cours'" class="cursor">▌</span></pre>
        </div>
      </template>

      <!-- Environnements -->
      <template v-else>
        <div class="head"><h2>Environnements</h2></div>
        <div class="envs">
          <section v-for="e in ENVS" :key="e.id" class="env" :data-env="e.id">
            <header>
              <b>{{ e.label }}</b><a>{{ e.url }}</a>
            </header>
            <div v-if="ci.current(e.id)" class="cur">
              <span class="badge" :style="{ '--c': '#2f9e44' }">● En ligne</span>
              <div><code>{{ ci.current(e.id)!.hash }}</code> {{ ci.current(e.id)!.message }}</div>
              <small>Pipeline #{{ ci.current(e.id)!.pipelineId }} · {{ ci.current(e.id)!.at }} · {{ ci.current(e.id)!.by }}</small>
            </div>
            <h4>Historique des déploiements</h4>
            <div v-for="(d, k) in history(e.id)" :key="k" class="dep">
              <span :class="d.kind">{{ d.kind === 'retour-arriere' ? 'Retour arrière' : 'Déploiement' }}</span>
              <code>{{ d.hash }}</code><span class="msg">{{ d.message }}</span><small>{{ d.at }} · {{ d.by }}</small>
              <button v-if="e.id === 'production' && k > 0 && d.hash !== ci.current('production')?.hash" class="small"
                :disabled="!ci.canDeployProd" :title="ci.canDeployProd ? '' : 'Réservé au DevOps'" @click="ci.rollback(d.pipelineId)">Revenir à cette version</button>
            </div>
          </section>
        </div>
      </template>
    </main>
  </div>
</template>

<style scoped>
.ci {
  height: 100%;
  display: flex;
  background: #fff;
  color: #1b2430;
  font-size: 0.84rem;
}
.nav {
  width: 200px;
  flex: none;
  background: #f6f7f9;
  border-right: 1px solid #e3e8ef;
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.proj {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 4px 6px 12px;
}
.proj small {
  display: block;
  color: #64748b;
  font-size: 0.7rem;
}
.logo {
  width: 30px;
  height: 30px;
  background: #12b5a6;
  color: #fff;
  font-weight: 800;
  display: grid;
  place-items: center;
}
.nav button {
  display: flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: none;
  padding: 7px 8px;
  font: inherit;
  text-align: left;
  cursor: pointer;
  color: #333c4a;
}
.nav button.on {
  background: #e7ebf2;
  font-weight: 700;
}
.spacer {
  flex: 1;
}
.hint {
  color: #64748b;
  font-size: 0.72rem;
  line-height: 1.45;
  padding: 6px;
}
.main {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: 14px 18px;
}
.head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}
h2 {
  font-size: 1.1rem;
}
.primary {
  background: #1f6feb;
  color: #fff;
  border: none;
  padding: 7px 12px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.primary:disabled {
  opacity: 0.5;
}
.link {
  border: none;
  background: none;
  color: #1f6feb;
  cursor: pointer;
  font: inherit;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  text-align: left;
  font-size: 0.7rem;
  text-transform: uppercase;
  color: #64748b;
  border-bottom: 1px solid #e3e8ef;
  padding: 6px;
}
td {
  padding: 8px 6px;
  border-bottom: 1px solid #eef1f5;
  vertical-align: middle;
}
td small {
  display: block;
  color: #64748b;
  font-size: 0.72rem;
}
.row {
  cursor: pointer;
}
.row:hover {
  background: #f6f8fb;
}
.badge {
  display: inline-block;
  border: 1px solid var(--c);
  color: var(--c);
  padding: 1px 8px;
  font-size: 0.74rem;
  font-weight: 700;
  white-space: nowrap;
}
code {
  font-family: Consolas, monospace;
  font-size: 0.78rem;
  background: #f1f3f5;
  padding: 0 4px;
}
.dots {
  white-space: nowrap;
}
.dots i {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border: 2px solid var(--c);
  color: var(--c);
  border-radius: 50%;
  font-style: normal;
  font-size: 0.66rem;
  font-weight: 800;
  margin-right: 4px;
}
.dim {
  color: #64748b;
}
.meta {
  color: #44506a;
  margin-bottom: 14px;
}
.graph {
  display: flex;
  gap: 18px;
  overflow-x: auto;
  padding-bottom: 8px;
  border-bottom: 1px solid #e3e8ef;
}
.stage {
  min-width: 170px;
}
.stage h4 {
  font-size: 0.74rem;
  color: #44506a;
  margin-bottom: 6px;
}
.job {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid #d6dce6;
  border-radius: 16px;
  padding: 5px 10px 5px 5px;
  margin-bottom: 6px;
  cursor: pointer;
  background: #fff;
}
.job.sel {
  border-color: #1f6feb;
  box-shadow: 0 0 0 1px #1f6feb;
}
.st {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--c);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 0.66rem;
  font-weight: 800;
  flex: none;
}
.jn {
  flex: 1;
  font-size: 0.8rem;
}
.play {
  border: 1px solid #7048e8;
  color: #7048e8;
  background: #fff;
  border-radius: 50%;
  width: 24px;
  height: 24px;
  cursor: pointer;
}
.play:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.bar {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 1px;
  height: 2px;
  background: #e3e8ef;
}
.bar i {
  display: block;
  height: 100%;
  background: #1971c2;
}
.logwrap {
  margin-top: 12px;
}
.loghead {
  display: flex;
  gap: 10px;
  background: #1b1f24;
  color: #e8e6e1;
  padding: 6px 10px;
  font-size: 0.78rem;
}
.log {
  background: #0e1116;
  color: #c9d1d9;
  font-family: Consolas, monospace;
  font-size: 0.76rem;
  line-height: 1.5;
  padding: 10px 12px;
  min-height: 160px;
  max-height: 320px;
  overflow: auto;
  white-space: pre-wrap;
}
.log .bad {
  color: #ff7b72;
}
.log .good {
  color: #7ee787;
}
.cursor {
  animation: blink 1s steps(2) infinite;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
.envs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 14px;
}
.env {
  border: 1px solid #e3e8ef;
  padding: 12px;
}
.env header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 10px;
}
.env header a {
  color: #1f6feb;
  font-size: 0.76rem;
}
.cur {
  background: #f6f8fb;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 12px;
}
.cur small {
  color: #64748b;
}
.env h4 {
  font-size: 0.72rem;
  text-transform: uppercase;
  color: #64748b;
  margin-bottom: 6px;
}
.dep {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid #eef1f5;
  font-size: 0.78rem;
}
.dep .msg {
  flex: 1;
  min-width: 120px;
}
.dep small {
  color: #64748b;
  width: 100%;
}
.deploiement {
  color: #2f9e44;
  font-weight: 700;
}
.retour-arriere {
  color: #e8590c;
  font-weight: 700;
}
.small {
  border: 1px solid #c3ccd9;
  background: #fff;
  font: inherit;
  font-size: 0.72rem;
  padding: 2px 8px;
  cursor: pointer;
}
.small:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
