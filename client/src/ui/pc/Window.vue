<script setup lang="ts">
import { ref } from 'vue'
import type { IconName } from '@/data/icons'
import Icon from '../Icon.vue'

defineProps<{ title: string; icon: IconName }>()
defineEmits<{ close: []; minimize: [] }>()
/** Fenêtre agrandie (plein bureau) ou légèrement en retrait. */
const maximized = ref(true)
</script>

<template>
  <div class="win" :class="{ max: maximized }">
    <div class="wbar" @dblclick="maximized = !maximized">
      <span class="wt"><Icon :name="icon" :size="15" />{{ title }}</span>
      <span class="ctl" title="Réduire" @click="$emit('minimize')"><i class="min" /></span>
      <span class="ctl" :title="maximized ? 'Niveau inférieur' : 'Agrandir'" @click="maximized = !maximized"><i :class="maximized ? 'restore' : 'max'" /></span>
      <span class="ctl close" title="Fermer" @click="$emit('close')">✕</span>
    </div>
    <div class="wbody"><slot /></div>
  </div>
</template>

<style scoped>
.win {
  position: absolute;
  inset: 24px 40px;
  background: #fff;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  border: 1px solid #8a9bb4;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.45);
}
.win.max {
  inset: 0;
  border: none;
  box-shadow: none;
}
.wbar {
  height: 32px;
  flex: none;
  background: #f3f3f3;
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid #e1e1e1;
  user-select: none;
}
.wt {
  flex: 1;
  font-size: 0.78rem;
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 10px;
  color: #1b1b1b;
}
.ctl {
  width: 46px;
  display: grid;
  place-items: center;
  cursor: pointer;
  font-size: 0.8rem;
  color: #1b1b1b;
}
.ctl:hover {
  background: #e5e5e5;
}
.ctl.close:hover {
  background: #c42b1c;
  color: #fff;
}
.ctl i {
  display: block;
  width: 10px;
}
.ctl .min {
  height: 1px;
  background: #1b1b1b;
}
.ctl .max {
  height: 10px;
  border: 1px solid #1b1b1b;
}
.ctl .restore {
  height: 8px;
  border: 1px solid #1b1b1b;
  box-shadow: 2px -2px 0 -1px #f3f3f3, 2px -2px 0 0 #1b1b1b;
}
.wbody {
  flex: 1;
  overflow: auto;
  background: #fff;
  min-height: 0;
}
</style>
