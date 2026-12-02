<script setup lang="ts">
import { ICONS, type IconName } from '@/data/icons'

withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 17 })
</script>

<template>
  <!-- Contenu SVG statique, défini dans data/icons.ts (jamais de saisie utilisateur). -->
  <span class="icon" :style="{ width: size + 'px', height: size + 'px' }" v-html="ICONS[name]" />
</template>

<style scoped>
.icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.icon :deep(svg) {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
