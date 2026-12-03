<script setup lang="ts">
import { MANAGER } from '@/data/colleagues'
import { initials } from '@/data/people'
import { useWelcomeStore } from '@/stores/welcome'

// Dialogue d'accueil avec Claire (premier jour). G ou « Suivant » pour avancer ; on peut passer.
const welcome = useWelcomeStore()
</script>

<template>
  <div v-if="welcome.active" class="ath welcome">
    <div class="box">
      <span class="avatar" :style="{ background: MANAGER.shirt }">{{ initials(MANAGER.name) }}</span>
      <div class="body">
        <div class="who">{{ MANAGER.name }} <span>· {{ MANAGER.job }}</span></div>
        <p>« {{ welcome.text }} »</p>
        <div class="actions">
          <span v-if="welcome.waiting" class="wait">Suis Claire jusqu’à l’écran mural</span>
          <button v-else class="next" @click="welcome.next()">{{ welcome.last ? 'Terminer' : 'Suivant' }} <kbd>G</kbd></button>
          <button class="skip" @click="welcome.skip()">Passer l’accueil</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.welcome {
  position: fixed;
  left: 50%;
  bottom: 17vh;
  transform: translateX(-50%);
  z-index: 26;
  width: min(680px, 86vw);
  pointer-events: auto;
}
.box {
  display: flex;
  gap: 14px;
  padding: 14px 16px;
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
}
.avatar {
  flex: none;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  font-weight: 700;
  color: #fff;
  font-family: var(--ath-font-title);
}
.body {
  flex: 1;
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
  margin: 6px 0 10px;
  line-height: 1.5;
}
.actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.next {
  background: var(--ath-accent);
  color: var(--ath-ink);
  border: 0;
  padding: 7px 12px;
  font-weight: 700;
  cursor: pointer;
}
.next kbd {
  margin-left: 6px;
  border: 1px solid var(--ath-ink);
  padding: 0 4px;
  font-family: inherit;
}
.wait {
  color: var(--ath-info);
}
.skip {
  margin-left: auto;
  background: none;
  border: 0;
  color: var(--ath-dim);
  cursor: pointer;
  text-decoration: underline;
}
</style>
