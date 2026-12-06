<script setup lang="ts">
import { useSettingsStore } from '@/stores/settings'
import { MANAGER } from '@/data/colleagues'
import { initials } from '@/data/people'
import { useGameStore } from '@/stores/game'
import { useWelcomeStore } from '@/stores/welcome'

// Intégration avec Claire dans la salle d'intégration. G ou « Suivant » pour avancer ; on peut
// passer. Devant le poste, Claire reste en bandeau au-dessus du bureau.
const welcome = useWelcomeStore()
const settings = useSettingsStore()
const game = useGameStore()
</script>

<template>
  <div v-if="welcome.active && game.pcOpen" class="ath welcome-banner">
    <span class="avatar small" :style="{ background: MANAGER.shirt }">{{ initials(MANAGER.name) }}</span>
    <p>« {{ settings.text(welcome.text) }} »</p>
  </div>
  <div v-else-if="welcome.active" class="ath welcome">
    <div class="box">
      <span class="avatar" :style="{ background: MANAGER.shirt }">{{ initials(MANAGER.name) }}</span>
      <div class="body">
        <div class="who">{{ MANAGER.name }} <span>· {{ MANAGER.job }}</span></div>
        <p>« {{ settings.text(welcome.text) }} »</p>
        <div class="actions">
          <span v-if="welcome.state.step === 'poste'" class="wait">Vise la chaise du poste et appuie sur {{ settings.label('interact') }}</span>
          <span v-else-if="welcome.waiting" class="wait">Découvre ton poste</span>
          <button v-else class="next" @click="welcome.next()">{{ welcome.last ? 'Rejoindre l’open space' : 'Suivant' }} <kbd>{{ settings.label('interact') }}</kbd></button>
          <button class="skip" @click="welcome.skip()">Passer l’intégration</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.welcome-banner {
  position: fixed;
  left: 50%;
  top: 10px;
  transform: translateX(-50%);
  z-index: 31;
  width: min(760px, 80vw);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
  pointer-events: none;
}
.welcome-banner p {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
}
.avatar.small {
  width: 32px;
  height: 32px;
  font-size: 12px;
}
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
