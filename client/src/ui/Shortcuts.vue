<script setup lang="ts">
const SHORTCUTS = [
  ['Z Q S D', 'se déplacer'],
  ['Maj', 'courir'],
  ['Souris', 'regarder'],
  ['G', 'interagir'],
  ['H', 'chat'],
  ['1', 'portable'],
  ['2', 'téléphone'],
  ['T', 'que faire ?'],
] as const
</script>

<template>
  <div class="panel shortcuts">
    <template v-for="[key, label] in SHORTCUTS" :key="key">
      <span class="key">{{ key }}</span>{{ ` ${label} ` }}
    </template>
  </div>
</template>

<style scoped>
.shortcuts {
  bottom: 0;
  left: 0;
  font-size: 0.65rem;
  color: #bdbbb5;
  opacity: 0.92;
}
.key {
  display: inline-block;
  font-weight: 700;
  background: var(--panel-2);
  border: 1px solid #3d444c;
  border-radius: 3px;
  padding: 1px 6px;
  margin: 2px 2px 0 0;
  color: #d8d6d0;
}
</style>
