<script setup lang="ts">
import { ROLES } from '@/data/roles'
import { isTeamRole, TEAM_IDS, ZONES } from '@/data/teams'
import { net } from '@/net/client'
import { useGameStore } from '@/stores/game'
import { useAttackStore } from '@/stores/attack'
import { useIncidentStore } from '@/stores/incident'

const game = useGameStore()
const incident = useIncidentStore()
const attack = useAttackStore()
</script>

<template>
  <!-- Outil de test (solo) : en partie en ligne, l'enseignant attribue les rôles. -->
  <div v-if="!net.online" class="apanel col selector">
    <span class="alabel">Rôle (test)</span>
    <div class="row chips">
      <button
        v-for="r in ROLES"
        :key="r.id"
        class="chip"
        :class="{ on: r.id === game.roleId }"
        :style="{ '--c': r.color }"
        :title="r.nom"
        @click="game.selectRole(r.id)"
      >
        <span class="swatch" />{{ r.court }}
      </button>
    </div>
    <span class="alabel">Équipe (test)</span>
    <div class="row chips">
      <button
        v-for="t in TEAM_IDS"
        :key="t"
        class="chip"
        :class="{ on: t === game.teamId && isTeamRole(game.roleId) }"
        :style="{ '--c': ZONES[t].color }"
        :disabled="!isTeamRole(game.roleId)"
        :title="isTeamRole(game.roleId) ? ZONES[t].nom : 'Ce rôle est au Pôle Aéropostale et sert les deux équipes'"
        @click="game.selectTeam(t)"
      >
        <span class="swatch" />{{ ZONES[t].court }}
      </button>
    </div>
    <span class="alabel">Réseau (test)</span>
    <div class="row chips">
      <button v-if="!incident.current" class="chip" @click="incident.trigger()">Faire tomber une panne</button>
      <template v-else>
        <span class="chip on" :title="incident.targetLabel(incident.current.target)">{{ incident.current.id }} en cours</span>
        <button class="chip" @click="incident.forceResolve()">Rétablir</button>
      </template>
    </div>
    <span class="alabel">Sécurité (test)</span>
    <div class="row chips">
      <button v-if="!attack.current" class="chip" @click="attack.trigger()">Lancer une cyberattaque</button>
      <template v-else>
        <span class="chip on">{{ attack.current.id }} {{ attack.current.alerted ? 'en cours' : '(signes faibles)' }}</span>
        <button class="chip" @click="attack.forceResolve()">Arrêter</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.selector {
  padding: 8px 10px;
  gap: 6px;
  cursor: auto;
}
.chips {
  gap: 4px;
  flex-wrap: wrap;
}
.chip {
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid transparent;
  padding: 2px 7px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ath-muted);
  cursor: pointer;
}
.chip:disabled {
  opacity: 0.4;
  cursor: default;
}
.chip:hover {
  color: var(--ath-text);
}
.chip.on {
  border-color: var(--c);
  color: var(--ath-text);
}
.swatch {
  width: 8px;
  height: 8px;
  background: var(--c);
}
</style>
