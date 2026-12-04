<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { connect, net } from '@/net/client'
import Home from '@/ui/lobby/Home.vue'
import ProfDashboard from '@/ui/lobby/ProfDashboard.vue'
import WaitingRoom from '@/ui/lobby/WaitingRoom.vue'

// Écran d'accueil → salle d'attente (étudiant) ou espace enseignant → jeu.
// Le jeu (Babylon, PHP…) n'est chargé qu'au moment de jouer.
const Game = defineAsyncComponent(() => import('./App.vue'))

if (new URLSearchParams(location.search).has('solo')) net.screen = 'jeu'
// Session en cours (rechargement de la page) : on se reconnecte pour la reprendre.
else if (net.profToken || localStorage.getItem('oss-player-token')) connect()
</script>

<template>
  <Game v-if="net.screen === 'jeu'" />
  <ProfDashboard v-else-if="net.screen === 'prof'" />
  <WaitingRoom v-else-if="net.screen === 'attente'" />
  <Home v-else />
</template>
