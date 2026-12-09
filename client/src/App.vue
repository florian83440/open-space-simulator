<script setup lang="ts">
import { installAudioUnlock } from '@/audio/context'
import { startSoundReactions } from '@/audio/reactions'
import { useAudioStore } from '@/stores/audio'
import { useGameStore } from '@/stores/game'
import { usePipelinesStore } from '@/stores/pipelines'
import { useProjectStore } from '@/stores/project'
import { useRequestsStore } from '@/stores/requests'
import GameCanvas from '@/ui/GameCanvas.vue'
import Hud from '@/ui/Hud.vue'
import DailyRoom from '@/ui/daily/DailyRoom.vue'
import EquipmentView from '@/ui/equipment/EquipmentView.vue'
import DeskDiag from '@/ui/incident/DeskDiag.vue'
import FieldView from '@/ui/fieldwork/FieldView.vue'
import ColleagueBubble from '@/ui/colleagues/ColleagueBubble.vue'
import VisitDialog from '@/ui/colleagues/VisitDialog.vue'
import WelcomeDialog from '@/ui/colleagues/WelcomeDialog.vue'
import CampaignWindow from '@/ui/campaign/CampaignWindow.vue'
import { useCampaignStore } from '@/stores/campaign'

const game = useGameStore()
// Le projet (demandes du client, revenus) et la CI (un pipeline par commit) tournent dès le début,
// même si personne n'a encore ouvert l'outil correspondant.
useProjectStore()
usePipelinesStore()
// Demandes des collègues et du client : une par rôle et par jour.
useRequestsStore()
// Mode Campagne : le script de la mission (inactif en jeu libre).
useCampaignStore()
// Son : débloqué au premier clic, réglages gardés sur le poste, effets branchés sur le projet.
useAudioStore()
installAudioUnlock()
startSoundReactions()
</script>

<template>
  <div class="loader" :class="{ hide: game.loaded }"><div class="spinner" /></div>
  <GameCanvas />
  <Hud />
  <EquipmentView />
  <DeskDiag />
  <FieldView />
  <DailyRoom />
  <ColleagueBubble />
  <WelcomeDialog />
  <VisitDialog />
  <CampaignWindow />
</template>

<style scoped>
.loader {
  position: fixed;
  inset: 0;
  background: #0e1118;
  display: grid;
  place-items: center;
  z-index: 50;
  transition: opacity 0.5s;
}
.loader.hide {
  opacity: 0;
  pointer-events: none;
}
.spinner {
  width: 46px;
  height: 46px;
  border: 4px solid #2a3137;
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
