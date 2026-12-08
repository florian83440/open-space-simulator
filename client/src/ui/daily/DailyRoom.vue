<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { personForRole } from '@/data/people'
import type { RoleId } from '@/data/roles'
import { useClockStore } from '@/stores/clock'
import { useDailyStore } from '@/stores/daily'
import { useGameStore } from '@/stores/game'
import Icon from '@/ui/Icon.vue'

// Salle virtuelle du daily, vue de dessus : toute l'équipe autour de la table. Chacun écrit son point
// (et le dit à voix haute en classe) ; le Scrum Master prend des notes et donne la parole.

const daily = useDailyStore()
const game = useGameStore()
const clock = useClockStore()

const W = 640
const H = 420
const CX = W / 2
const CY = H / 2

const seats = computed(() => {
  const list = daily.members
  return list.map((role, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / list.length
    const p = personForRole(role, game.teamId)
    return {
      role,
      x: CX + Math.cos(a) * 250,
      y: CY + Math.sin(a) * 145,
      color: p.color,
      first: daily.displayName(role).split(' ')[0]!,
      initials: p.name.split(' ').map((s) => s[0]).join('').slice(0, 2),
      title: p.title,
    }
  })
})

const speaker = computed<RoleId>(() => daily.floor ?? 'sm')
const lastSpeech = computed(() => [...daily.lines].reverse().find((l) => l.kind !== 'note' && l.role === speaker.value) ?? null)
const myTurn = computed(() => daily.live && !daily.isSM && daily.floor === game.roleId)
const timer = computed(() => `${Math.floor(daily.remaining / 60)}:${String(daily.remaining % 60).padStart(2, '0')}`)
const dev = import.meta.env.DEV
const notes = computed(() => daily.lines.filter((l) => l.kind === 'note'))
/** Points écrits par les joueurs (compte rendu de fin). */
const points = computed(() => daily.lines.filter((l) => l.kind === 'point'))
const first = (r: RoleId) => daily.displayName(r).split(' ')[0]

function clickSeat(r: RoleId) {
  if (!daily.isSM || !daily.live) return
  daily.giveFloor(r === 'sm' || daily.floor === r ? null : r)
}

const log = ref<HTMLElement | null>(null)
watch(
  () => daily.lines.length,
  async () => {
    await nextTick()
    log.value?.scrollTo({ top: log.value.scrollHeight })
  },
)
</script>

<template>
  <div v-if="daily.open" class="daily" role="dialog" aria-label="Daily stand-up">
    <header class="bar">
      <Icon name="users" />
      <strong>Daily stand-up</strong>
      <span class="muted">{{ clock.dayLabel }} · {{ clock.label }} · sprint 12</span>
      <span class="grow" />
      <span v-if="daily.live" class="live">● En direct</span>
      <span v-if="daily.live" class="timer" :class="{ low: daily.remaining <= 15 }">{{ timer }}</span>
      <button v-if="dev" class="dev-leave" title="Développement uniquement" @click="daily.leave()">Quitter (dev)</button>
    </header>

    <div v-if="daily.live" class="body">
      <section class="room">
        <svg :viewBox="`0 0 ${W} ${H}`" class="plan" aria-hidden="true">
          <rect x="8" y="8" :width="W - 16" :height="H - 16" rx="4" class="floor" />
          <ellipse :cx="CX" :cy="CY" rx="175" ry="88" class="table" />
          <text :x="CX" :y="CY - 6" class="table-label">DAILY</text>
          <text :x="CX" :y="CY + 16" class="table-sub">15 min · debout</text>
          <g
            v-for="s in seats"
            :key="s.role"
            class="seat"
            :class="{ speaking: daily.floor === s.role || (!daily.floor && s.role === 'sm'), clickable: daily.isSM && s.role !== 'sm', me: s.role === game.roleId }"
            @click="clickSeat(s.role)"
          >
            <title>{{ s.first }} — {{ s.title }}</title>
            <circle :cx="s.x" :cy="s.y" r="36" class="ring" />
            <circle :cx="s.x" :cy="s.y" r="27" :fill="s.color" />
            <text :x="s.x" :y="s.y + 6" class="initials">{{ s.initials }}</text>
            <text :x="s.x" :y="s.y + 52" class="name">{{ s.role === game.roleId ? 'Toi' : s.first }}</text>
            <g v-if="s.role === 'sm'">
              <circle :cx="s.x + 22" :cy="s.y - 22" r="9" class="mic" />
              <text :x="s.x + 22" :y="s.y - 18" class="mic-t">SM</text>
            </g>
          </g>
        </svg>

        <div class="speech">
          <template v-if="myTurn">
            <strong class="mine">À toi ! Écris ton point (et dis-le à voix haute en classe) :</strong>
            <span>ce que tu as fait hier · ce que tu fais aujourd’hui · tes blocages.</span>
          </template>
          <template v-else-if="daily.isSM">
            <strong>{{ daily.floor ? `${first(daily.floor)} a la parole` : 'Tu as la parole' }}</strong>
            <span v-if="lastSpeech && daily.floor">« {{ lastSpeech.text }} »</span>
            <span v-else class="muted">Clique sur un membre pour lui donner la parole ; clique à nouveau pour la reprendre.</span>
          </template>
          <template v-else>
            <strong>{{ first(speaker) }} a la parole</strong>
            <span v-if="lastSpeech">« {{ lastSpeech.text }} »</span>
          </template>
        </div>
      </section>

      <aside class="side">
        <h3>Fil du daily</h3>
        <div ref="log" class="log">
          <p v-if="!daily.lines.length" class="muted">Le daily commence…</p>
          <p v-for="(l, i) in daily.lines" :key="i" class="line" :class="l.kind">
            <b :style="{ color: personForRole(l.role, game.teamId).color }">{{ l.who }}</b>
            <span v-if="l.kind === 'note'" class="tag">note</span>
            <span v-else-if="l.kind === 'point'" class="tag point">point</span>
            {{ l.text }}
          </p>
        </div>
        <form class="write" @submit.prevent="daily.write()">
          <input
            v-model="daily.draft"
            maxlength="200"
            :placeholder="daily.isSM ? 'Note, consigne, blocage à suivre…' : 'Ton point : hier, aujourd’hui, blocages…'"
            aria-label="Écrire dans le daily"
          />
          <button type="submit" :disabled="!daily.draft.trim()"><Icon name="send" :size="15" /></button>
        </form>
        <p class="locked">{{ daily.isSM ? 'Tes notes forment le compte rendu.' : 'Écris ton point quand tu as la parole.' }}</p>
      </aside>
    </div>

    <div v-else class="end">
      <h2>Daily terminé</h2>
      <template v-if="points.length">
        <p class="muted">Points de l’équipe :</p>
        <ul>
          <li v-for="(n, i) in points" :key="`p${i}`"><b>{{ n.who }}</b> : {{ n.text }}</li>
        </ul>
      </template>
      <p class="muted">Compte rendu du Scrum Master :</p>
      <ul>
        <li v-for="(n, i) in notes" :key="i">{{ n.text }}</li>
        <li v-if="!notes.length" class="muted">Aucune note.</li>
      </ul>
      <button class="primary" @click="daily.close()">Reprendre le travail</button>
    </div>
  </div>
</template>

<style scoped>
.daily {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: rgba(10, 13, 18, 0.94);
  display: flex;
  flex-direction: column;
  color: var(--text);
  font-family: var(--font);
}
.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 18px;
  background: var(--panel);
  border-bottom: 1px solid var(--border);
}
.dev-leave {
  background: transparent;
  color: var(--muted);
  border: 1px dashed var(--border);
  border-radius: var(--radius);
  padding: 4px 10px;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
}
.dev-leave:hover {
  color: var(--text);
}
.grow {
  flex: 1;
}
.muted {
  color: var(--muted);
}
.live {
  color: #e5484d;
  font-weight: 600;
  font-size: 13px;
}
.timer {
  font-variant-numeric: tabular-nums;
  font-size: 20px;
  font-weight: 700;
  min-width: 56px;
  text-align: right;
}
.timer.low {
  color: #f5b83d;
}
.body {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 340px;
  min-height: 0;
}
.room {
  display: flex;
  flex-direction: column;
  padding: 18px;
  gap: 12px;
  min-height: 0;
}
.plan {
  flex: 1;
  min-height: 0;
  width: 100%;
}
.floor {
  fill: #1b1f24;
  stroke: var(--border);
  stroke-width: 2;
}
.table {
  fill: #6b5a45;
  stroke: #4a3e30;
  stroke-width: 3;
}
.table-label {
  fill: #e9dcc8;
  font: 700 22px var(--font-title);
  text-anchor: middle;
  letter-spacing: 4px;
}
.table-sub {
  fill: #cdbfa9;
  font-size: 13px;
  text-anchor: middle;
}
.seat .ring {
  fill: none;
  stroke: transparent;
  stroke-width: 4;
}
.seat.me .ring {
  stroke: var(--border);
}
.seat.speaking .ring {
  stroke: var(--accent);
  animation: pulse 1.2s ease-in-out infinite;
}
.seat.clickable {
  cursor: pointer;
}
.seat.clickable:hover .ring {
  stroke: #9aa1a8;
}
.initials {
  fill: #fff;
  font: 700 18px var(--font);
  text-anchor: middle;
  pointer-events: none;
}
.name {
  fill: var(--text);
  font-size: 14px;
  text-anchor: middle;
}
.mic {
  fill: #f0a500;
  stroke: #1b1f24;
  stroke-width: 2;
}
.mic-t {
  fill: #1b1f24;
  font: 700 9px var(--font);
  text-anchor: middle;
}
@keyframes pulse {
  50% {
    stroke-opacity: 0.35;
  }
}
.speech {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 72px;
  font-size: 14px;
  line-height: 1.45;
}
.speech .mine {
  color: var(--accent);
}
.side {
  display: flex;
  flex-direction: column;
  background: var(--panel);
  border-left: 1px solid var(--border);
  min-height: 0;
}
.side h3 {
  font: 600 14px var(--font-title);
  padding: 12px 14px;
  border-bottom: 1px solid var(--border);
}
.log {
  flex: 1;
  overflow-y: auto;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  line-height: 1.4;
}
.line.note {
  background: var(--panel-2);
  border-left: 3px solid #f0a500;
  padding: 4px 8px;
}
.tag.point {
  color: #12b5a6;
}
.tag {
  font-size: 10px;
  text-transform: uppercase;
  color: #f0a500;
  margin: 0 4px;
}
.write {
  display: flex;
  gap: 6px;
  padding: 10px;
  border-top: 1px solid var(--border);
}
.write input {
  flex: 1;
  background: #15181c;
  border: 1px solid var(--border);
  color: var(--text);
  padding: 8px;
  border-radius: var(--radius);
  font: inherit;
}
.write button,
.primary {
  background: var(--accent);
  color: var(--accent-ink);
  border: 0;
  border-radius: var(--radius);
  padding: 0 12px;
  cursor: pointer;
  font-weight: 600;
}
.write button:disabled {
  opacity: 0.4;
  cursor: default;
}
.locked {
  padding: 12px 14px;
  border-top: 1px solid var(--border);
  color: var(--muted);
  font-size: 13px;
  display: flex;
  gap: 6px;
  align-items: center;
}
.end {
  margin: auto;
  width: min(560px, 90vw);
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.end h2 {
  font: 600 20px var(--font-title);
}
.end ul {
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 14px;
}
.primary {
  align-self: flex-end;
  padding: 9px 16px;
}
</style>
