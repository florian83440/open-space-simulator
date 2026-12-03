<script setup lang="ts">
import { computed } from 'vue'
import { getColleague } from '@/data/colleagues'
import { initials } from '@/data/people'
import { useColleaguesStore } from '@/stores/colleagues'
import { useGameStore } from '@/stores/game'

// Un collègue est venu au poste avec une question : on ne peut pas la passer (pas de fermeture,
// Échap sans effet), une seule réponse, et la bonne réponse n'est jamais affichée.
const store = useColleaguesStore()
const game = useGameStore()
const v = computed(() => store.visit)
const who = computed(() => (v.value ? getColleague(v.value.colleagueId) : undefined))
const ok = computed(() => !!v.value && v.value.answer === v.value.question.ok)
</script>

<template>
  <div v-if="v && who" class="ath backdrop">
    <div class="card apanel" role="dialog" aria-modal="true">
      <header>
        <span class="avatar" :style="{ background: who.shirt }">{{ initials(who.name) }}</span>
        <div>
          <div class="who">{{ who.name }}</div>
          <div class="job">{{ who.job }} · {{ who.team }} · vient te voir</div>
        </div>
      </header>
      <p class="q">« {{ v.question.text }} »</p>
      <p class="hint">Toi qui es {{ game.role.nom }}, tu peux m’aider ?</p>
      <div class="choices">
        <button
          v-for="(c, i) in v.question.choices"
          :key="i"
          :disabled="v.answer !== null"
          :class="{ picked: v.answer === i }"
          @click="store.answer(i)"
        >
          <b>{{ String.fromCharCode(65 + i) }}</b> {{ c }}
        </button>
      </div>
      <template v-if="v.feedback">
        <p class="feedback" :class="{ good: ok }">« {{ v.feedback }} »</p>
        <button class="end" @click="store.endVisit()">Retourner au travail</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(6, 8, 12, 0.55);
  display: grid;
  place-items: center;
  pointer-events: auto;
}
.card {
  width: min(620px, 92vw);
  padding: 18px 20px;
  background: var(--ath-panel-strong);
}
header {
  display: flex;
  gap: 12px;
  align-items: center;
}
.avatar {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  font-weight: 700;
  color: #fff;
  font-family: var(--ath-font-title);
}
.who {
  font-family: var(--ath-font-title);
  font-weight: 700;
  font-size: 17px;
  color: var(--ath-accent);
}
.job {
  color: var(--ath-muted);
  font-size: 12px;
}
.q {
  font-size: 15px;
  line-height: 1.5;
  margin: 16px 0 4px;
}
.hint {
  margin: 0 0 12px;
  color: var(--ath-muted);
  font-size: 12px;
}
.choices {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.choices button {
  text-align: left;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 2px solid var(--ath-border);
  color: var(--ath-text);
  font-size: 13px;
  line-height: 1.4;
  cursor: pointer;
}
.choices button b {
  color: var(--ath-accent);
  margin-right: 6px;
}
.choices button:not(:disabled):hover {
  border-color: var(--ath-accent);
}
.choices button:disabled {
  cursor: default;
  opacity: 0.55;
}
.choices button.picked {
  opacity: 1;
  border-color: var(--ath-text);
}
.feedback {
  margin: 14px 0 10px;
  padding: 8px 10px;
  border-left: 3px solid var(--ath-warn);
  background: rgba(255, 255, 255, 0.04);
}
.feedback.good {
  border-left-color: var(--ath-ok);
}
.end {
  background: var(--ath-accent);
  color: var(--ath-ink);
  border: 0;
  padding: 9px 14px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: var(--ath-shadow);
}
</style>
