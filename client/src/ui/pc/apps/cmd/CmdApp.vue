<script setup lang="ts">
import { computed } from 'vue'
import { wifiStatus } from '@/logic/network/floor'
import { useGameStore } from '@/stores/game'
import { useIncidentStore } from '@/stores/incident'
import CommandPrompt from './CommandPrompt.vue'

/** Invite de commandes du poste du joueur (son réseau réel). */
const game = useGameStore()
const incident = useIncidentStore()
const status = computed(() => incident.myNet ?? wifiStatus(incident.sw, game.zoneId))
const host = computed(() =>
  game.device === 'laptop' ? `PORTABLE-${game.roleId.toUpperCase()}` : `PC-ILOT${(game.seat?.island ?? 0) + 1}`,
)
/** Le support qui teste depuis un poste fixe compte comme un test sur place. */
function ran() {
  const i = game.seat?.island
  if (game.roleId === 'support' && game.device !== 'laptop' && i !== undefined && incident.current)
    Promise.resolve(incident.tested(i)).catch(() => {})
}
</script>

<template>
  <CommandPrompt :status="status" :host="host" @ran="ran" />
</template>
