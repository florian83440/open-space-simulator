<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { linkStatus, outletLabel, patchedFrom, UPLINK } from '@/logic/network/switch'
import type { SwitchTarget } from './switchTarget'

// Face avant de la baie (brassage au clic) + console série du switch.

// Le parent remonte le composant (key) quand il change de cible.
const props = defineProps<{ target: SwitchTarget }>()
const { sw, term, promptText, holding } = props.target
const t = props.target
const lab = (i: number) => outletLabel(sw.value, i)

const VW = 960
const PX = (i: number) => 90 + ((i - 1) % 12) * 68
const PY = (i: number, top: number) => top + Math.floor((i - 1) / 12) * 62
const PP_TOP = 40
const SW_TOP = 250

const cables = computed(() =>
  Object.entries(sw.value.patch).map(([pp, port]) => {
    // Décalage par rangée pour que les cordons ne se superposent pas.
    const off = (i: number) => (i > 12 ? 10 : -10)
    const a = { x: PX(Number(pp)) + 22 + off(Number(pp)), y: PY(Number(pp), PP_TOP) + 34 }
    const b = { x: PX(port) + 22 + off(port), y: PY(port, SW_TOP) + 8 }
    return { key: pp, d: `M${a.x},${a.y} C${a.x},${a.y + 90} ${b.x},${b.y - 90} ${b.x},${b.y}` }
  }),
)
const ppInfo = (i: number) => {
  const label = lab(i)
  const dev = sw.value.devices[label]
  const to = sw.value.patch[i]
  return `PP-${i} · prise ${label}${dev ? ` · ${dev} branché au mur` : ' · rien de branché au mur'}${to ? ` · brassé sur Gi0/${to}` : ''}`
}
const portInfo = (n: number) => {
  const pp = patchedFrom(sw.value, n)
  const p = sw.value.running.ports[n - 1]!
  return `Gi0/${n} · ${linkStatus(sw.value, n)}${n === UPLINK ? ' · liaison pare-feu' : pp ? ` · câble depuis PP-${pp}` : ''}${p.description ? ` · ${p.description}` : ''}`
}
const led = (n: number) => ({ connected: '#40c057', notconnect: '#343a40', disabled: '#f59f00' })[linkStatus(sw.value, n)]

// ----- Console
const line = ref('')
const history: string[] = []
let hIdx = 0
const screen = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
function send() {
  void t.run(line.value)
  if (line.value.trim()) history.push(line.value)
  hIdx = history.length
  line.value = ''
}
function key(e: KeyboardEvent) {
  if (e.key === 'ArrowUp' && hIdx > 0) {
    line.value = history[--hIdx] ?? ''
    e.preventDefault()
  } else if (e.key === 'ArrowDown') {
    hIdx = Math.min(history.length, hIdx + 1)
    line.value = history[hIdx] ?? ''
    e.preventDefault()
  }
}
watch(
  () => term.value.length,
  async () => {
    await nextTick()
    screen.value?.scrollTo({ top: screen.value.scrollHeight })
  },
)
onMounted(() => {
  input.value?.focus()
  screen.value?.scrollTo({ top: screen.value.scrollHeight })
})
</script>

<template>
  <div class="sw">
    <section class="rack">
      <div class="hint">
        Brassage : clique une prise du panneau puis un port du switch pour poser un cordon ; clique un cordon branché pour le retirer.
        <b v-if="holding">Cordon en main depuis PP-{{ holding }} ({{ lab(holding) }})…</b>
      </div>
      <svg :viewBox="`0 0 ${VW} 390`" class="front">
        <rect x="20" y="20" :width="VW - 40" height="150" class="pp-body" />
        <text x="34" y="36" class="unit">PANNEAU DE BRASSAGE</text>
        <rect x="20" y="230" :width="VW - 40" height="150" class="sw-body" />
        <text x="34" y="246" class="unit light">{{ sw.running.hostname }} — 24 × GbE</text>
        <g v-for="i in 24" :key="'pp' + i" class="port" :class="{ held: holding === i, used: !!sw.patch[i] }" @click="t.clickPatch(i)">
          <title>{{ ppInfo(i) }}</title>
          <rect :x="PX(i)" :y="PY(i, PP_TOP) + 8" width="44" height="26" rx="2" class="jack" />
          <circle :cx="PX(i) + 38" :cy="PY(i, PP_TOP) + 4" r="3" :class="sw.devices[lab(i)] ? 'wall-on' : 'wall-off'" />
          <text :x="PX(i) + 22" :y="PY(i, PP_TOP) + 48" class="lbl">{{ lab(i) }}</text>
          <text :x="PX(i) + 2" :y="PY(i, PP_TOP) + 5" class="num">{{ i }}</text>
        </g>
        <g v-for="n in 24" :key="'sw' + n" class="port" :class="{ uplink: n === UPLINK }" @click="t.clickPort(n)">
          <title>{{ portInfo(n) }}</title>
          <rect :x="PX(n)" :y="PY(n, SW_TOP) + 8" width="44" height="26" rx="2" class="jack dark" />
          <rect :x="PX(n) + 2" :y="PY(n, SW_TOP)" width="12" height="5" :fill="led(n)" />
          <text :x="PX(n) + 22" :y="PY(n, SW_TOP) + 48" class="lbl light">Gi0/{{ n }}</text>
        </g>
        <path v-for="c in cables" :key="c.key" :d="c.d" class="cable" />
        <path :d="`M${PX(24) + 22},${PY(24, SW_TOP) + 34} q0,30 60,30`" class="cable uplink-c" />
      </svg>
      <div class="legend">
        <span><i class="dot on" /> lien actif</span><span><i class="dot dis" /> port désactivé</span><span><i class="dot off" /> pas de lien</span>
        <span><i class="dot wall" /> équipement branché à la prise murale</span>
      </div>
    </section>
    <section class="console" @click="input?.focus()">
      <div ref="screen" class="screen">
        <div v-for="(l, i) in term" :key="i" class="ln">{{ l || ' ' }}</div>
      </div>
      <form class="cmd" @submit.prevent="send">
        <span class="prompt">{{ promptText }}</span>
        <input ref="input" v-model="line" spellcheck="false" autocomplete="off" aria-label="Commande du switch" @keydown="key" />
      </form>
    </section>
  </div>
</template>

<style scoped>
.sw {
  flex: 1;
  display: grid;
  grid-template-rows: auto 1fr;
  min-height: 0;
}
.rack {
  padding: 10px 14px 6px;
  border-bottom: 1px solid var(--border);
}
.hint {
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 6px;
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.hint b {
  color: #4dabf7;
}
.front {
  width: 100%;
  max-height: 38vh;
  display: block;
}
.pp-body {
  fill: #cfd4da;
}
.sw-body {
  fill: #3a4149;
}
.unit {
  font: 700 11px var(--font);
  fill: #495057;
}
.unit.light {
  fill: #ced4da;
}
.port {
  cursor: pointer;
}
.jack {
  fill: #1b1f24;
  stroke: #868e96;
}
.jack.dark {
  fill: #111418;
}
.port:hover .jack {
  stroke: var(--accent);
  stroke-width: 2;
}
.port.held .jack {
  stroke: #4dabf7;
  stroke-width: 3;
}
.port.uplink {
  cursor: default;
}
.lbl {
  font: 600 11px var(--font);
  text-anchor: middle;
  fill: #343a40;
}
.lbl.light {
  fill: #ced4da;
}
.num {
  font: 9px var(--font);
  fill: #495057;
}
.wall-on {
  fill: #2f9e44;
}
.wall-off {
  fill: #adb5bd;
}
.cable {
  fill: none;
  stroke: #4dabf7;
  stroke-width: 3;
  pointer-events: none;
  opacity: 0.8;
}
.uplink-c {
  stroke: #ffd43b;
}
.legend {
  display: flex;
  gap: 16px;
  font-size: 11px;
  color: var(--muted);
  margin-top: 4px;
}
.dot {
  display: inline-block;
  width: 10px;
  height: 6px;
  margin-right: 4px;
}
.dot.on {
  background: #40c057;
}
.dot.dis {
  background: #f59f00;
}
.dot.off {
  background: #343a40;
  outline: 1px solid #555;
}
.dot.wall {
  background: #2f9e44;
  border-radius: 50%;
  width: 7px;
  height: 7px;
}
.console {
  background: #0b0d0f;
  display: flex;
  flex-direction: column;
  min-height: 0;
  font: 13px/1.35 'IBM Plex Mono', Consolas, 'Courier New', monospace;
  color: #d0f0d0;
  cursor: text;
}
.screen {
  flex: 1;
  overflow-y: auto;
  padding: 8px 12px 0;
}
.ln {
  white-space: pre;
}
.cmd {
  display: flex;
  gap: 6px;
  padding: 2px 12px 10px;
}
.prompt {
  white-space: pre;
}
.cmd input {
  flex: 1;
  background: none;
  border: 0;
  outline: none;
  color: inherit;
  font: inherit;
  caret-color: #d0f0d0;
}
</style>
