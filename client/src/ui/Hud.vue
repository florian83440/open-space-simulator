<script setup lang="ts">
import { useGameStore } from '@/stores/game'
import Chat from './Chat.vue'
import Crosshair from './Crosshair.vue'
import GuideTip from './GuideTip.vue'
import Prompt from './Prompt.vue'
import RoleCard from './RoleCard.vue'
import RoleSelector from './RoleSelector.vue'
import Shortcuts from './Shortcuts.vue'
import Desktop from './pc/Desktop.vue'
import Hotbar from './Hotbar.vue'
import Phone from './Phone.vue'
import Toasts from './Toasts.vue'

const game = useGameStore()
</script>

<template>
  <div class="hud">
    <RoleCard />
    <RoleSelector />
    <Shortcuts />
    <div class="panel status">Zone : <b>{{ game.zone }}</b><br />{{ game.fps }} fps</div>
    <Crosshair />
    <Prompt />
    <Chat v-if="game.chatOpen" />
    <Desktop v-if="game.pcOpen" />
    <Hotbar />
    <Phone v-if="game.phoneOpen" />
    <Toasts />
    <GuideTip />
  </div>
</template>

<style scoped>
.hud {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 10;
}
.status {
  bottom: 0;
  right: 0;
  font-size: 0.65rem;
  color: var(--muted);
  text-align: right;
}
.status b {
  color: var(--text);
}
</style>
