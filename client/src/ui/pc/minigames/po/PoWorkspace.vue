<script setup lang="ts">
import { useGameStore } from '@/stores/game'
import { usePoStore } from '@/stores/po'
import BacklogPriority from './BacklogPriority.vue'
import UserStories from './UserStories.vue'

const game = useGameStore()
const po = usePoStore()
</script>

<template>
  <div class="wtabs">
    <button :class="{ on: po.tab === 'stories' }" @click="po.tab = 'stories'">Atelier user stories</button>
    <button :class="{ on: po.tab === 'backlog' }" @click="po.tab = 'backlog'">Priorisation du backlog</button>
    <span class="pts">Points : {{ game.points }}</span>
  </div>
  <UserStories v-if="po.tab === 'stories'" />
  <BacklogPriority v-else />
</template>
