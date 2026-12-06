<script setup lang="ts">
import { computed, ref } from 'vue'
import { ROLES, type RoleId } from '@/data/roles'
import { TEAM_IDS, TEAM_ROLES, ZONES, type TeamId } from '@/data/teams'
import { net } from '@/net/client'
import { useGameStore } from '@/stores/game'

const game = useGameStore()
const role = ref<RoleId>(game.roleId)
const team = ref<TeamId>(game.teamId)
const inTeam = computed(() => TEAM_ROLES.includes(role.value))

function start() {
  game.selectRole(role.value)
  game.selectTeam(team.value)
  net.online = false
  net.screen = 'jeu'
}
</script>

<template>
  <form class="side panel" @submit.prevent="start">
    <h2 class="h">Jouer en solo</h2>
    <p class="muted">Mode test, sans serveur. Les collègues sont joués par l’ordinateur ; on peut changer de rôle en jeu.</p>

    <span class="label">Rôle de départ</span>
    <div class="roles" role="radiogroup" aria-label="Rôle de départ">
      <button
        v-for="r in ROLES"
        :key="r.id"
        type="button"
        role="radio"
        :aria-checked="role === r.id"
        :class="{ on: role === r.id }"
        :title="r.mission"
        @click="role = r.id"
      >
        <i :style="{ background: r.color }" />{{ r.nom }}
      </button>
    </div>

    <template v-if="inTeam">
      <span class="label">Équipe</span>
      <div class="seg">
        <button v-for="t in TEAM_IDS" :key="t" type="button" :class="{ on: team === t }" @click="team = t">{{ ZONES[t].court }}</button>
      </div>
    </template>
    <p v-else class="muted small">Ce rôle fait partie du {{ ZONES.transverse.nom }} : il sert les deux équipes.</p>

    <button class="cta">Lancer la journée</button>
  </form>
</template>

<style scoped>
.side {
  top: 180px !important;
}
.roles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.roles button {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 2px solid var(--ath-border);
  background: transparent;
  color: var(--ath-muted);
  text-align: left;
  font-size: 13px;
}
.roles button i {
  flex: none;
  width: 10px;
  height: 10px;
}
.roles button:hover {
  border-color: var(--ath-muted);
}
.roles button.on {
  border-color: var(--ath-accent);
  color: var(--ath-text);
  font-weight: 600;
}
.small {
  font-size: 12px;
}
</style>
