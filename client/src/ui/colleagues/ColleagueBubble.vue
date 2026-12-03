<script setup lang="ts">
import { computed } from 'vue'
import { speaker } from '@/data/colleagues'
import { initials } from '@/data/people'
import { useColleaguesStore } from '@/stores/colleagues'

// Réplique d'un collègue à qui l'on parle (G) : bulle au-dessus de la barre rapide.
const store = useColleaguesStore()
const who = computed(() => (store.bubble ? speaker(store.bubble.colleagueId) : undefined))
</script>

<template>
  <Transition name="pop">
    <div v-if="store.bubble && who" class="ath bubble apanel" @click="store.hideBubble()">
      <span class="avatar" :style="{ background: who.shirt }">{{ initials(who.name) }}</span>
      <div>
        <div class="who">{{ who.name }} <span>· {{ who.job }}, {{ who.team }}</span></div>
        <p>« {{ store.bubble.text }} »</p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.bubble {
  position: fixed;
  left: 50%;
  bottom: 17vh;
  transform: translateX(-50%);
  z-index: 25;
  max-width: min(640px, 80vw);
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 14px;
  cursor: pointer;
  pointer-events: auto;
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-border);
  box-shadow: var(--ath-shadow);
}
.avatar {
  flex: none;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  font-weight: 700;
  color: #fff;
  font-family: var(--ath-font-title);
}
.who {
  font-family: var(--ath-font-title);
  font-weight: 700;
  color: var(--ath-accent);
}
.who span {
  color: var(--ath-muted);
  font-weight: 400;
  font-family: var(--ath-font);
  font-size: 12px;
}
p {
  margin: 4px 0 0;
  line-height: 1.45;
}
.pop-enter-active,
.pop-leave-active {
  transition: opacity 0.2s, transform 0.2s;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}
</style>
