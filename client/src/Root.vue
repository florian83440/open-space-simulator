<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { connect, net } from '@/net/client'
import { missionById } from '@/data/campaign/missions'
import { setCampaign } from '@/logic/campaign'
import { useGameStore } from '@/stores/game'
import Home from '@/ui/lobby/Home.vue'
import ProfDashboard from '@/ui/lobby/ProfDashboard.vue'
import WaitingRoom from '@/ui/lobby/WaitingRoom.vue'

// Écran d'accueil → salle d'attente (étudiant) ou espace enseignant → jeu.
// Le jeu (Babylon, PHP…) n'est chargé qu'au moment de jouer.
const Game = defineAsyncComponent(() => import('./App.vue'))

const params = new URLSearchParams(location.search)
const mission = missionById(params.get('campagne') ?? '')
// ?campagne=m1 : une mission de la campagne (bouton « Rejouer » du bilan).
if (mission) {
  setCampaign(mission.id)
  useGameStore().selectRole(mission.roles[0]!)
  net.screen = 'jeu'
} else if (params.has('solo')) net.screen = 'jeu'
// Session en cours (rechargement de la page) : on se reconnecte pour la reprendre.
else if (net.profToken || localStorage.getItem('oss-player-token')) connect()
</script>

<template>
  <Game v-if="net.screen === 'jeu'" />
  <ProfDashboard v-else-if="net.screen === 'prof'" />
  <WaitingRoom v-else-if="net.screen === 'attente'" />
  <Home v-else />
</template>
