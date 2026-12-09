<script setup lang="ts">
import { computed } from 'vue'
import { ROLES } from '@/data/roles'
import { useGameStore } from '@/stores/game'
import { useProjectStore } from '@/stores/project'

/** Qui fait attendre un lot, et dans combien de temps son collègue PNJ s'en chargera. */
const props = defineProps<{ lotId: string }>()
const game = useGameStore()
const project = useProjectStore()

const info = computed(() => project.relayInfo(props.lotId))
const mine = computed(() => info.value?.role === game.roleId)
const first = computed(() => info.value?.colleague.split(' ')[0] ?? '')
const court = computed(() => ROLES.find((r) => r.id === info.value?.role)?.court ?? '')
const left = computed(() => {
  const s = Math.max(0, Math.ceil(info.value?.left ?? 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
})
</script>

<template>
  <div v-if="info" class="relay" :class="{ mine, soon: (info.left ?? 0) < 60 }">
    <template v-if="mine">
      ⏱ L’équipe attend {{ info.todo }}. Sans nouvelle de toi dans <b>{{ left }}</b>, {{ first }} ({{ court }}) s’en chargera, sans
      points pour toi.
    </template>
    <template v-else>
      En attente du {{ court }} pour {{ info.todo }} · sinon {{ first }} s’en charge dans <b>{{ left }}</b>
    </template>
  </div>
</template>

<style scoped>
.relay {
  font-size: 0.76rem;
  color: #64748b;
  margin-top: 4px;
}
.relay.mine {
  color: #8a5a00;
  background: #fff6e0;
  border-left: 3px solid #f5b83d;
  padding: 5px 8px;
}
.relay.mine.soon {
  color: #a1281e;
  background: #fde8e6;
  border-left-color: #d9433a;
}
</style>
