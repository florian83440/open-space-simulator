<script setup lang="ts">
import { computed, ref } from 'vue'
import { attackDef, attackEvents } from '@/logic/attacks'
import { recentEvents, SIEM_T0 as T0, type SecurityEvent, type Severity } from '@/logic/securityEvents'
import { useAttackStore } from '@/stores/attack'
import { formatTime, useClockStore } from '@/stores/clock'
import Icon from '../../../Icon.vue'
import AttackResponse from './AttackResponse.vue'

const clock = useClockStore()
const attack = useAttackStore()
const t = computed(() => T0 + clock.elapsed)
/** Heure murale d'un événement (t en secondes de jeu). */
const at = (e: SecurityEvent) => {
  const s = Math.floor(9 * 3600 + e.t - T0)
  return `${formatTime(Math.floor(s / 60))}:${String(((s % 60) + 60) % 60).padStart(2, '0')}`
}

const SEV: Record<Severity, { label: string; color: string; level: number }> = {
  info: { label: 'Info', color: '#4dabf7', level: 0 },
  low: { label: 'Faible', color: '#82c91e', level: 1 },
  medium: { label: 'Moyenne', color: '#fab005', level: 2 },
  high: { label: 'Haute', color: '#fd7e14', level: 3 },
  critical: { label: 'Critique', color: '#fa5252', level: 4 },
}
const SEVS = Object.keys(SEV) as Severity[]

const minSev = ref<Severity>('info')
const query = ref('')
const paused = ref(false)
const frozenAt = ref(0)
const now = computed(() => (paused.value ? frozenAt.value : t.value))
function togglePause() {
  frozenAt.value = t.value
  paused.value = !paused.value
}

/** Flux ordinaire + événements des cyberattaques (en cours et récentes), plus récent en premier. */
const all = computed(() => {
  const runs = [attack.current, ...attack.history.slice(0, 3)].filter((r) => !!r)
  const extra = runs.flatMap((r) => {
    const def = attackDef(r.attack)
    return def ? attackEvents(def, r.ind, r.no, r.startT, now.value, r.endT) : []
  })
  return [...recentEvents(now.value, 200), ...extra].sort((a, b) => b.t - a.t).slice(0, 200)
})
const events = computed(() =>
  all.value.filter((e) => {
    if (SEV[e.severity].level < SEV[minSev.value].level) return false
    const q = query.value.trim().toLowerCase()
    return !q || `${e.title} ${e.source} ${e.user} ${e.host} ${e.rule}`.toLowerCase().includes(q)
  }),
)
const counts = computed(() => {
  const c = Object.fromEntries(SEVS.map((s) => [s, 0])) as Record<Severity, number>
  all.value.forEach((e) => c[e.severity]++)
  return c
})
/** Histogramme : événements par tranche de 60 s sur les 20 dernières minutes. */
const buckets = computed(() => {
  const n = 20
  const b = Array.from({ length: n }, () => ({ total: 0, alert: 0 }))
  for (const e of all.value) {
    const k = n - 1 - Math.floor((now.value - e.t) / 60)
    if (k >= 0 && k < n) {
      b[k]!.total++
      if (SEV[e.severity].level >= 3) b[k]!.alert++
    }
  }
  return b
})
const maxBucket = computed(() => Math.max(1, ...buckets.value.map((b) => b.total)))
const topSources = computed(() => {
  const m = new Map<string, number>()
  all.value.filter((e) => SEV[e.severity].level >= 2).forEach((e) => m.set(e.source, (m.get(e.source) ?? 0) + 1))
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
})

const selectedId = ref<number | null>(null)
const selected = computed(() => all.value.find((e) => e.id === selectedId.value))
</script>

<template>
  <div class="siem">
    <header>
      <Icon name="shield" :size="18" /><b>SIEM</b><span class="dim">· Événements de sécurité</span>
      <span class="spacer" />
      <button class="pause" @click="togglePause">{{ paused ? '▶ Reprendre' : '❚❚ Pause' }}</button>
      <span class="live" :class="{ off: paused }"><i />{{ paused ? 'En pause' : 'Flux en direct' }}</span>
    </header>
    <div class="page">
      <AttackResponse :events="all" @filter="(q) => (query = q)" />
      <div class="counters">
        <div v-for="s in [...SEVS].reverse()" :key="s" class="counter" :style="{ '--c': SEV[s].color }">
          <span>{{ SEV[s].label }}</span><b>{{ counts[s] }}</b>
        </div>
      </div>
      <div class="row2">
        <section class="card chart">
          <h3>Événements par minute <small>20 dernières minutes</small></h3>
          <div class="bars">
            <div v-for="(b, k) in buckets" :key="k" class="col" :title="`${b.total} événements, ${b.alert} alertes`">
              <i class="tot" :style="{ height: (b.total / maxBucket) * 100 + '%' }"><i class="al" :style="{ height: b.total ? (b.alert / b.total) * 100 + '%' : 0 }" /></i>
            </div>
          </div>
          <div class="legend"><span><i style="background: #364fc7" />Tous</span><span><i style="background: #fd7e14" />Haute et critique</span></div>
        </section>
        <section class="card">
          <h3>Sources suspectes <small>gravité ≥ moyenne</small></h3>
          <div v-for="[src, n] in topSources" :key="src" class="src" @click="query = src">
            <code>{{ src }}</code><span class="sbar"><i :style="{ width: (n / topSources[0]![1]) * 100 + '%' }" /></span><b>{{ n }}</b>
          </div>
        </section>
      </div>
      <section class="card events">
        <div class="filters">
          <h3>Événements</h3>
          <span class="spacer" />
          <label>Gravité min.
            <select v-model="minSev"><option v-for="s in SEVS" :key="s" :value="s">{{ SEV[s].label }}</option></select>
          </label>
          <input v-model="query" placeholder="Filtrer (IP, utilisateur, hôte, règle…)" />
        </div>
        <div class="split">
          <div class="tablewrap">
            <table>
              <thead><tr><th>Heure</th><th>Gravité</th><th>Règle</th><th>Description</th><th>Source</th><th>Utilisateur</th><th>Hôte</th></tr></thead>
              <tbody>
                <tr v-for="e in events.slice(0, 120)" :key="e.id" :class="{ on: e.id === selectedId }" @click="selectedId = e.id">
                  <td class="mono">{{ at(e) }}</td>
                  <td><span class="sev" :style="{ background: SEV[e.severity].color }">{{ SEV[e.severity].label }}</span></td>
                  <td class="mono">{{ e.rule }}</td>
                  <td>{{ e.title }}</td>
                  <td class="mono">{{ e.source }}</td>
                  <td class="mono">{{ e.user }}</td>
                  <td>{{ e.host }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <aside v-if="selected" class="detail">
            <div class="dh">Détail de l'événement <span class="x" @click="selectedId = null">✕</span></div>
            <dl>
              <dt>Identifiant</dt><dd class="mono">evt-{{ selected.id }}</dd>
              <dt>Heure</dt><dd class="mono">{{ at(selected) }}</dd>
              <dt>Gravité</dt><dd><span class="sev" :style="{ background: SEV[selected.severity].color }">{{ SEV[selected.severity].label }}</span></dd>
              <dt>Règle</dt><dd class="mono">{{ selected.rule }}</dd>
              <dt>Description</dt><dd>{{ selected.title }}</dd>
              <dt>IP source</dt><dd class="mono">{{ selected.source }} <small>{{ selected.source.startsWith('10.') ? '(interne)' : '(externe)' }}</small></dd>
              <dt>Utilisateur</dt><dd class="mono">{{ selected.user }}</dd>
              <dt>Hôte cible</dt><dd>{{ selected.host }}</dd>
            </dl>
            <button class="ghost" @click="query = selected.source">Filtrer sur cette source</button>
          </aside>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.siem {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #10141b;
  color: #c9d1d9;
  font-family: 'Segoe UI', system-ui, sans-serif;
  font-size: 0.78rem;
}
header {
  height: 44px;
  flex: none;
  background: #161b22;
  border-bottom: 1px solid #30363d;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  color: #f0f6fc;
}
.dim {
  opacity: 0.6;
}
.spacer {
  flex: 1;
}
.pause,
.ghost {
  background: #21262d;
  border: 1px solid #30363d;
  color: #c9d1d9;
  border-radius: 4px;
  padding: 4px 10px;
  font: inherit;
  cursor: pointer;
}
.live {
  display: flex;
  align-items: center;
  gap: 6px;
}
.live i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f85149;
  animation: blink 1.2s infinite;
}
.live.off i {
  background: #8b949e;
  animation: none;
}
@keyframes blink {
  50% {
    opacity: 0.25;
  }
}
.page {
  flex: 1;
  overflow: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.counters {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
}
.counter {
  background: #161b22;
  border: 1px solid #30363d;
  border-left: 3px solid var(--c);
  border-radius: 4px;
  padding: 8px 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.counter b {
  font-size: 1.4rem;
  color: var(--c);
}
.row2 {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 10px;
}
.card {
  background: #161b22;
  border: 1px solid #30363d;
  border-radius: 4px;
  padding: 10px 12px;
}
h3 {
  font-size: 0.85rem;
  color: #f0f6fc;
  margin-bottom: 8px;
}
h3 small {
  font-weight: 400;
  color: #8b949e;
  margin-left: 6px;
}
.bars {
  height: 110px;
  display: flex;
  align-items: flex-end;
  gap: 3px;
  border-bottom: 1px solid #30363d;
}
.col {
  flex: 1;
  height: 100%;
  display: flex;
  align-items: flex-end;
}
.tot {
  width: 100%;
  background: #364fc7;
  border-radius: 2px 2px 0 0;
  display: flex;
  align-items: flex-end;
  transition: height 0.4s;
}
.al {
  width: 100%;
  background: #fd7e14;
}
.legend {
  display: flex;
  gap: 14px;
  margin-top: 6px;
  color: #8b949e;
}
.legend i {
  display: inline-block;
  width: 9px;
  height: 9px;
  margin-right: 5px;
  border-radius: 2px;
}
.src {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  cursor: pointer;
}
.src code {
  width: 110px;
  font-family: Consolas, monospace;
}
.sbar {
  flex: 1;
  height: 6px;
  background: #21262d;
  border-radius: 3px;
  overflow: hidden;
}
.sbar i {
  display: block;
  height: 100%;
  background: #f85149;
}
.events {
  flex: 1;
  min-height: 260px;
  display: flex;
  flex-direction: column;
}
.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.filters h3 {
  margin: 0;
}
select,
input {
  background: #0d1117;
  border: 1px solid #30363d;
  color: #c9d1d9;
  border-radius: 4px;
  padding: 4px 8px;
  font: inherit;
  margin-left: 4px;
}
input {
  width: 260px;
}
.split {
  flex: 1;
  display: flex;
  gap: 10px;
  min-height: 0;
}
.tablewrap {
  flex: 1;
  overflow: auto;
  max-height: 360px;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  position: sticky;
  top: 0;
  background: #161b22;
  text-align: left;
  color: #8b949e;
  font-weight: 600;
  padding: 5px 6px;
  border-bottom: 1px solid #30363d;
}
td {
  padding: 4px 6px;
  border-bottom: 1px solid #21262d;
  white-space: nowrap;
}
tbody tr {
  cursor: pointer;
}
tbody tr:hover,
tbody tr.on {
  background: #1f2630;
}
.mono {
  font-family: Consolas, monospace;
}
.sev {
  color: #10141b;
  font-weight: 700;
  border-radius: 3px;
  padding: 0 6px;
  font-size: 0.7rem;
}
.detail {
  width: 270px;
  flex: none;
  background: #0d1117;
  border: 1px solid #30363d;
  border-radius: 4px;
  padding: 10px;
  align-self: flex-start;
}
.dh {
  display: flex;
  justify-content: space-between;
  font-weight: 600;
  color: #f0f6fc;
  margin-bottom: 8px;
}
.x {
  cursor: pointer;
}
dl {
  display: grid;
  grid-template-columns: 84px 1fr;
  gap: 6px;
  margin-bottom: 10px;
}
dt {
  color: #8b949e;
}
dd small {
  color: #8b949e;
}
</style>
