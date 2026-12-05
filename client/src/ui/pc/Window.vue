<script setup lang="ts">
import { ref } from 'vue'
import type { IconName } from '@/data/icons'
import Icon from '../Icon.vue'

/** Fenêtre du poste : carrée façon Windows, ou barre d'en-tête façon GNOME si `linux`. */
defineProps<{ title: string; icon: IconName; linux?: boolean }>()
defineEmits<{ close: []; minimize: [] }>()
/** Fenêtre agrandie (plein bureau) ou légèrement en retrait. */
const maximized = ref(true)
</script>

<template>
  <div class="win" :class="{ max: maximized, linux }">
    <div v-if="linux" class="wbar" @dblclick="maximized = !maximized">
      <span class="wt"><Icon :name="icon" :size="15" />{{ title }}</span>
      <span class="gctl" title="Réduire" @click="$emit('minimize')"><i class="min" /></span>
      <span class="gctl" :title="maximized ? 'Restaurer' : 'Maximiser'" @click="maximized = !maximized"><i :class="maximized ? 'restore' : 'max'" /></span>
      <span class="gctl" title="Fermer" @click="$emit('close')">✕</span>
    </div>
    <div v-else class="wbar" @dblclick="maximized = !maximized">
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
/* GNOME : coins arrondis, titre centré, boutons ronds */
.win.linux {
  inset: 18px 28px;
  border: 1px solid #c0c0c0;
  border-radius: 10px;
}
.win.linux.max {
  inset: 8px 8px 8px 8px;
  border-radius: 10px;
  border: none;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
}
.linux .wbar {
  height: 38px;
  background: #ebebeb;
  border-bottom: 1px solid #d0d0d0;
  align-items: center;
  gap: 8px;
  padding: 0 8px 0 0;
}
.linux .wt {
  justify-content: center;
  font-weight: 700;
  font-size: 0.8rem;
  color: #2e3436;
  padding-left: 96px;
}
.gctl {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #dadada;
  display: grid;
  place-items: center;
  cursor: pointer;
  font-size: 0.66rem;
  color: #2e3436;
}
.gctl:hover {
  background: #c8c8c8;
}
.gctl i {
  display: block;
  width: 8px;
}
.gctl .min {
  height: 1.5px;
  background: #2e3436;
}
.gctl .max,
.gctl .restore {
  height: 8px;
  border: 1.5px solid #2e3436;
  box-sizing: border-box;
}
.gctl .restore {
  width: 7px;
  height: 7px;
}
.wbody {
  flex: 1;
  overflow: auto;
  background: #fff;
  min-height: 0;
}
</style>
