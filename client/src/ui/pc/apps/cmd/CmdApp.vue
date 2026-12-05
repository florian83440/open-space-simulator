<script setup lang="ts">
import { computed } from 'vue'
import { wifiStatus } from '@/logic/network/floor'
import { useGameStore } from '@/stores/game'
import { useIncidentStore } from '@/stores/incident'
import CommandPrompt from './CommandPrompt.vue'

/** Invite de commandes (Windows) ou terminal (Linux) du poste du joueur, sur son réseau réel. */
const game = useGameStore()
const incident = useIncidentStore()
const status = computed(() => incident.myNet ?? wifiStatus(incident.sw, game.zoneId))
const host = computed(() =>
  game.device === 'laptop' ? `PORTABLE-${game.roleId.toUpperCase()}` : `PC-ILOT${(game.seat?.island ?? 0) + 1}`,
)
/** Sous Linux, l'utilisateur est la partie locale de son adresse (yanis.morel). */
const user = computed(() => (game.pcOs === 'linux' ? game.me.email.split('@')[0] : undefined))
/** Le support qui teste depuis un poste fixe compte comme un test sur place. */
function ran() {
  const i = game.seat?.island
  if (game.roleId === 'support' && game.device !== 'laptop' && i !== undefined && incident.current)
    Promise.resolve(incident.tested(i)).catch(() => {})
}
</script>

<template>
  <CommandPrompt :key="game.pcOs" :status="status" :host="host" :user="user" :wifi="game.device === 'laptop'" @ran="ran" />
</template>
