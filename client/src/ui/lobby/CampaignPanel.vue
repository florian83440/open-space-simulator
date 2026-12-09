<script setup lang="ts">
import { ref } from 'vue'
import { MISSIONS, MISSIONS_TO_COME } from '@/data/campaign/missions'
import { getRole } from '@/data/roles'
import { setCampaign, type MissionId } from '@/logic/campaign'
import { net } from '@/net/client'
import { loadResults } from '@/stores/campaign'
import { useGameStore } from '@/stores/game'

// Mode Campagne : missions guidées, un ou deux rôles à la fois, dans l'ordre de la chaîne (docs/campagne.md).
const results = loadResults()
const chosen = ref<MissionId>(MISSIONS.find((m) => !results[m.id])?.id ?? MISSIONS[0]!.id)

function start() {
  const m = MISSIONS.find((x) => x.id === chosen.value)!
  setCampaign(m.id)
  const game = useGameStore()
  game.selectRole(m.roles[0]!)
  game.selectTeam('a')
  net.online = false
  net.screen = 'jeu'
}
</script>

<template>
  <form class="side panel" @submit.prevent="start">
    <h2 class="h">Campagne</h2>
    <p class="muted">
      Des missions guidées pour découvrir les métiers un ou deux à la fois, sur un même lot : la remise étudiante de TechShop. Seul, tu
      changes de rôle quand le guide te le dit ; les autres rôles sont tenus par tes collègues.
    </p>
    <div class="missions" role="radiogroup" aria-label="Mission">
      <button
        v-for="m in MISSIONS"
        :key="m.id"
        type="button"
        role="radio"
        :aria-checked="chosen === m.id"
        :class="{ on: chosen === m.id }"
        @click="chosen = m.id"
      >
        <span class="n">{{ m.n }}</span>
        <span class="txt">
          <b>{{ m.title }}</b> <span class="roles">{{ m.roles.map((r) => getRole(r).court).join(' + ') }} · {{ m.phase }}</span>
          <span class="sum">{{ m.summary }}</span>
        </span>
        <span class="stars" :title="results[m.id] ? `Meilleur score : ${results[m.id]!.score} / 100` : 'Pas encore jouée'">
          {{ '★'.repeat(results[m.id]?.stars ?? 0) }}<i>{{ '★'.repeat(3 - (results[m.id]?.stars ?? 0)) }}</i>
        </span>
      </button>
      <div v-for="m in MISSIONS_TO_COME" :key="m.n" class="soon">
        <span class="n">{{ m.n }}</span><span class="txt"><b>{{ m.title }}</b> <span class="roles">{{ m.roles }} · bientôt</span></span>
      </div>
    </div>
    <button class="cta">Lancer la mission</button>
  </form>
</template>

<style scoped>
.side {
  top: 150px !important;
}
.missions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 470px;
  overflow: auto;
}
.missions button,
.soon {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 12px;
  border: 2px solid var(--ath-border);
  background: transparent;
  color: var(--ath-muted);
  text-align: left;
  font: inherit;
  font-size: 13px;
}
.missions button {
  cursor: pointer;
}
.missions button.on {
  border-color: var(--ath-accent);
  color: var(--ath-text);
}
.soon {
  opacity: 0.45;
  padding: 6px 12px;
}
.n {
  flex: none;
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  background: var(--ath-border);
  color: var(--ath-text);
  font-weight: 700;
}
.on .n {
  background: var(--ath-accent);
  color: var(--ath-ink);
}
.txt {
  flex: 1;
}
.roles {
  color: var(--ath-accent);
  font-size: 12px;
}
.sum {
  display: block;
  font-size: 12px;
  margin-top: 2px;
}
.stars {
  flex: none;
  color: var(--ath-accent);
  letter-spacing: 2px;
}
.stars i {
  font-style: normal;
  color: var(--ath-border);
}
</style>
