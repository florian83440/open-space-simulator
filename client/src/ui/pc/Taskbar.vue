<script setup lang="ts">
import type { PcApp } from '@/data/workstation'
import Icon from '../Icon.vue'

defineProps<{ app: PcApp | undefined }>()
defineEmits<{ home: [] }>()
</script>

<template>
  <div class="taskbar">
    <span class="tapp" title="Bureau" @click="$emit('home')">
      <span class="start"><i /><i /><i /><i /></span>
    </span>
    <span v-if="app" class="tapp on"><Icon :name="app.icon" />{{ app.nom }}</span>
    <span class="clock">TechCorp OS · Échap pour quitter le poste</span>
  </div>
</template>

<style scoped>
.taskbar {
  height: 42px;
  background: rgba(8, 16, 32, 0.9);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  color: #cdd8e8;
  font-size: 0.76rem;
}
.tapp {
  background: rgba(255, 255, 255, 0.14);
  border-radius: 6px;
  padding: 5px 10px;
  cursor: pointer;
  display: flex;
  gap: 6px;
  align-items: center;
}
.tapp.on {
  background: rgba(255, 255, 255, 0.3);
  color: #fff;
}
.start {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px;
}
.start i {
  width: 7px;
  height: 7px;
  background: #5bc0ff;
  border-radius: 1px;
}
.clock {
  margin-left: auto;
  opacity: 0.8;
}
</style>
