<script setup lang="ts">
import { computed, ref } from 'vue'
import { cpuHistory, hostState, HOSTS, metricsAt, problemsAt, type HostState } from '@/logic/monitoring'
import { formatTime, useClockStore } from '@/stores/clock'
import Icon from '../../../Icon.vue'

const clock = useClockStore()
/** Secondes de « vie » du SI : on part d'un historique déjà rempli. */
const T0 = 3600
const t = computed(() => T0 + clock.elapsed)

const rows = computed(() =>
  HOSTS.map((h) => {
    const m = metricsAt(h, t.value)
    return { host: h, m, state: hostState(m), hist: cpuHistory(h, t.value) }
  }),
)
const problems = computed(() => problemsAt(t.value))
const counts = computed(() => {
  const c: Record<HostState, number> = { ok: 0, warning: 0, critical: 0 }
  rows.value.forEach((r) => c[r.state]++)
  return c
})
const selected = ref<string | null>(null)
const sel = computed(() => rows.value.find((r) => r.host.id === selected.value) ?? rows.value[0]!)

const STATE: Record<HostState, { label: string; color: string }> = {
  ok: { label: 'OK', color: '#2f9e44' },
  warning: { label: 'Avertissement', color: '#f08c00' },
  critical: { label: 'Critique', color: '#e03131' },
}
const barColor = (v: number, warn: number, crit: number) => (v >= crit ? '#e03131' : v >= warn ? '#f08c00' : '#2f9e44')

function spark(values: number[], w: number, h: number) {
  const step = w / (values.length - 1)
  return values.map((v, k) => `${(k * step).toFixed(1)},${(h - (v / 100) * h).toFixed(1)}`).join(' ')
}
</script>

<template>
  <div class="sup">
    <header>
      <Icon name="pulse" :size="18" /><b>Supervision</b><span class="dim">· TechCorp — infrastructure</span>
      <span class="spacer" />
      <span class="live"><i />Temps réel · {{ clock.label }}</span>
    </header>
    <div class="page">
      <div class="tiles">
        <div class="tile"><span>Hôtes</span><b>{{ HOSTS.length }}</b></div>
        <div class="tile" :style="{ '--c': STATE.ok.color }"><span>OK</span><b>{{ counts.ok }}</b></div>
        <div class="tile" :style="{ '--c': STATE.warning.color }"><span>Avertissement</span><b>{{ counts.warning }}</b></div>
        <div class="tile" :style="{ '--c': STATE.critical.color }"><span>Critique</span><b>{{ counts.critical }}</b></div>
      </div>

      <div class="grid">
        <section class="card">
          <h3>Problèmes en cours <small>{{ problems.length }}</small></h3>
          <table>
            <thead><tr><th>Gravité</th><th>Hôte</th><th>Problème</th></tr></thead>
            <tbody>
              <tr v-for="(p, k) in problems" :key="k">
                <td><span class="sev" :style="{ background: STATE[p.severity].color }">{{ STATE[p.severity].label }}</span></td>
                <td>{{ p.host }}</td>
                <td>{{ p.text }}</td>
              </tr>
              <tr v-if="!problems.length"><td colspan="3" class="none">Aucun problème.</td></tr>
            </tbody>
          </table>
        </section>

        <section class="card">
          <h3>{{ sel.host.id }} <small>{{ sel.host.label }} · {{ sel.host.ip }}</small></h3>
          <div class="chartlabel">Charge CPU — 3 dernières minutes</div>
          <svg class="chart" viewBox="0 0 400 120" preserveAspectRatio="none">
            <line v-for="y in [30, 60, 90]" :key="y" x1="0" x2="400" :y1="y" :y2="y" class="gridline" />
            <polygon :points="`0,120 ${spark(sel.hist, 400, 120)} 400,120`" class="area" />
            <polyline :points="spark(sel.hist, 400, 120)" class="line" />
          </svg>
          <div class="kv">
            <span>CPU <b>{{ sel.m.cpu }} %</b></span><span>Mémoire <b>{{ sel.m.ram }} %</b></span><span>Disque <b>{{ sel.m.disk }} %</b></span>
          </div>
        </section>
      </div>

      <section class="card">
        <h3>Hôtes</h3>
        <table class="hosts">
          <thead><tr><th>État</th><th>Hôte</th><th>Adresse</th><th>CPU</th><th>Mémoire</th><th>Disque</th><th>Tendance CPU</th></tr></thead>
          <tbody>
            <tr v-for="r in rows" :key="r.host.id" :class="{ on: sel.host.id === r.host.id }" @click="selected = r.host.id">
              <td><span class="dot" :style="{ background: STATE[r.state].color }" />{{ STATE[r.state].label }}</td>
              <td><b>{{ r.host.id }}</b><small>{{ r.host.label }}</small></td>
              <td>{{ r.host.ip }}</td>
              <td v-for="[v, w, c] in ([[r.m.cpu, 78, 92], [r.m.ram, 90, 101], [r.m.disk, 85, 90]] as const)" :key="w + '-' + c">
                <div class="bar"><i :style="{ width: v + '%', background: barColor(v, w, c) }" /></div>
                <span class="pct">{{ v }} %</span>
              </td>
              <td>
                <svg width="110" height="26" viewBox="0 0 110 26"><polyline :points="spark(r.hist, 110, 26)" class="line thin" /></svg>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="foot dim">Dernière collecte : {{ formatTime(clock.minutes) }} — intervalle 1 s</div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.sup {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f1f3f5;
  color: #212529;
  font-family: 'Segoe UI', system-ui, sans-serif;
  font-size: 0.8rem;
}
header {
  height: 44px;
  flex: none;
  background: #1d2733;
  color: #e9ecef;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
}
.dim {
  opacity: 0.65;
}
.spacer {
  flex: 1;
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
  background: #40c057;
  animation: blink 1.6s infinite;
}
@keyframes blink {
  50% {
    opacity: 0.3;
  }
}
.page {
  flex: 1;
  overflow: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}
.tile {
  background: #fff;
  border-radius: 4px;
  padding: 10px 14px;
  border-top: 3px solid var(--c, #495057);
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #495057;
}
.tile b {
  font-size: 1.6rem;
  color: var(--c, #212529);
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.card {
  background: #fff;
  border-radius: 4px;
  padding: 12px 14px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
h3 {
  font-size: 0.88rem;
  margin-bottom: 8px;
}
h3 small {
  font-weight: 400;
  color: #868e96;
  margin-left: 6px;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  text-align: left;
  font-weight: 600;
  color: #868e96;
  padding: 6px;
  border-bottom: 1px solid #e9ecef;
}
td {
  padding: 6px;
  border-bottom: 1px solid #f1f3f5;
  vertical-align: middle;
}
td small {
  display: block;
  color: #868e96;
}
.hosts tbody tr {
  cursor: pointer;
}
.hosts tbody tr:hover,
.hosts tbody tr.on {
  background: #f8f9fa;
}
.sev {
  color: #fff;
  border-radius: 3px;
  padding: 1px 6px;
  font-weight: 600;
  font-size: 0.7rem;
}
.dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  margin-right: 6px;
}
.none {
  color: #868e96;
  text-align: center;
}
.bar {
  width: 80px;
  height: 7px;
  background: #e9ecef;
  border-radius: 4px;
  overflow: hidden;
  display: inline-block;
  vertical-align: middle;
}
.bar i {
  display: block;
  height: 100%;
  transition: width 0.6s;
}
.pct {
  margin-left: 6px;
  font-variant-numeric: tabular-nums;
}
.chartlabel {
  color: #868e96;
  margin-bottom: 4px;
}
.chart {
  width: 100%;
  height: 120px;
  background: #fbfcfd;
  border: 1px solid #e9ecef;
}
.gridline {
  stroke: #e9ecef;
  stroke-width: 1;
}
.area {
  fill: rgba(28, 126, 214, 0.12);
}
.line {
  fill: none;
  stroke: #1c7ed6;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.line.thin {
  stroke-width: 1.5;
}
.kv {
  display: flex;
  gap: 18px;
  margin-top: 8px;
  color: #495057;
}
.foot {
  margin-top: 8px;
}
</style>
