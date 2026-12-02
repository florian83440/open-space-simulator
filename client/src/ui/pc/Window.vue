<script setup lang="ts">
import type { IconName } from '@/data/icons'
import Icon from '../Icon.vue'

defineProps<{ title: string; icon: IconName }>()
defineEmits<{ close: [] }>()
</script>

<template>
  <div class="win">
    <div class="wbar">
      <span class="wt"><Icon :name="icon" :size="16" />{{ title }}</span>
      <span class="wx" @click="$emit('close')">✕</span>
    </div>
    <div class="wbody"><slot /></div>
  </div>
</template>

<style scoped>
.win {
  position: absolute;
  inset: 10px;
  background: #fff;
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 14px 48px rgba(0, 0, 0, 0.45);
}
.wbar {
  height: 34px;
  background: #f0f2f6;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border-bottom: 1px solid #dde2ea;
}
.wt {
  flex: 1;
  font-size: 0.82rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 7px;
}
.wx {
  width: 28px;
  height: 24px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.wx:hover {
  background: #e03131;
  color: #fff;
}
.wbody {
  flex: 1;
  overflow: auto;
  background: #fff;
  min-height: 0;
}
</style>
