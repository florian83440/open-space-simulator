<script setup lang="ts">
import type { PcApp } from '@/data/workstation'
import { useClockStore } from '@/stores/clock'
import { useMailStore } from '@/stores/mail'
import Icon from '../Icon.vue'

defineProps<{ app: PcApp | undefined }>()
defineEmits<{ home: [] }>()
const clock = useClockStore()
const mail = useMailStore()
</script>

<template>
  <div class="taskbar">
    <span class="tapp" title="Bureau" @click="$emit('home')">
      <span class="start"><i /><i /><i /><i /></span>
    </span>
    <span v-if="app" class="tapp on"><Icon :name="app.icon" />{{ app.nom }}</span>
    <span class="hint">Échap pour quitter le poste</span>
    <span v-if="mail.unread" class="mail" :title="`${mail.unread} courriel(s) non lu(s)`"><Icon name="mail" :size="15" />{{ mail.unread }}</span>
    <span class="clock"><b>{{ clock.label }}</b><small>{{ clock.dayLabel }}</small></span>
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
  flex: none;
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
.hint {
  margin-left: auto;
  opacity: 0.6;
  margin-right: 10px;
}
.mail {
  display: flex;
  align-items: center;
  gap: 4px;
  background: #0f6cbd;
  color: #fff;
  border-radius: 10px;
  padding: 2px 8px;
  font-weight: 600;
}
.clock {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  line-height: 1.15;
  padding-left: 8px;
}
.clock small {
  opacity: 0.7;
}
</style>
