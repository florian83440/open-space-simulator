<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '@/stores/game'
import { MINIGAMES } from '../minigames'

const game = useGameStore()
const minigame = computed(() => MINIGAMES[game.roleId])
</script>

<template>
  <div class="work">
    <component :is="minigame" v-if="minigame" />
    <div v-else class="wpad soon">
      Le mini-jeu du rôle « {{ game.role.nom }} » arrive bientôt.<br />
      <span>Le modèle est en place avec le Product Owner — change de rôle sur <b>PO</b> pour l'essayer.</span>
    </div>
  </div>
</template>

<!-- Styles communs à tous les mini-jeux (non scopés, préfixés par .work). -->
<style src="../minigames/minigame.css"></style>

<style scoped>
.soon {
  color: #64748b;
  font-size: 0.9rem;
  line-height: 1.6;
}
.soon span {
  font-size: 0.8rem;
}
</style>
