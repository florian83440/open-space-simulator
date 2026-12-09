<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useGameStore } from '@/stores/game'
import Crosshair from './Crosshair.vue'
import GuideTip from './GuideTip.vue'
import CampaignGuide from './campaign/CampaignGuide.vue'
import { inCampaign } from '@/logic/campaign'
import Hotbar from './Hotbar.vue'
import Inventory from './Inventory.vue'
import Phone from './Phone.vue'
import Prompt from './Prompt.vue'
import RoleCard from './RoleCard.vue'
import RoleSelector from './RoleSelector.vue'
import TaskTracker from './TaskTracker.vue'
import TeamPanel from './TeamPanel.vue'
import Toasts from './Toasts.vue'
import Desktop from './pc/Desktop.vue'

const game = useGameStore()
/** Pendant une mission de la campagne, le guide de mission remplace le guide F1 et le sélecteur de rôle de test. */
const campaign = inCampaign()

/**
 * L'ATH est maquetté en 1600×900 (docs/ATH_specs.md) : on travaille en px de référence dans un
 * calque mis à l'échelle de la fenêtre, ancré aux bords (les panneaux restent dans les coins).
 */
const REF_W = 1600
const REF_H = 900
const size = ref({ w: window.innerWidth, h: window.innerHeight })
const onResize = () => (size.value = { w: window.innerWidth, h: window.innerHeight })
onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => window.removeEventListener('resize', onResize))

const layer = computed(() => {
  const { w, h } = size.value
  const k = Math.min(1.35, Math.max(0.6, Math.min(w / REF_W, h / REF_H)))
  return { width: `${w / k}px`, height: `${h / k}px`, transform: `scale(${k})` }
})
</script>

<template>
  <div class="hud">
    <div class="ath layer" :style="layer">
      <template v-if="!game.pcOpen">
        <div class="col top-left">
          <RoleSelector v-if="!campaign" />
          <RoleCard />
        </div>
        <div class="col top-right">
          <TeamPanel />
        </div>
        <TaskTracker />
        <Crosshair />
        <Prompt />
        <Inventory v-if="game.inventoryOpen" />
        <Hotbar />
        <Phone v-if="game.phoneOpen" />
        <CampaignGuide v-if="campaign" />
        <GuideTip v-else />
      </template>
      <Toasts />
    </div>
    <Desktop v-if="game.pcOpen" />
    <!-- Devant le poste, le guide « Que faire ? » reste là, posé au-dessus de la barre des tâches. -->
    <div v-if="game.pcOpen" class="ath dock"><CampaignGuide v-if="campaign" docked /><GuideTip v-else docked /></div>
  </div>
</template>

<style scoped>
.hud {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 10;
}
/* Au-dessus du poste (.backdrop, z-index 30), à l'échelle réelle. */
.dock {
  position: fixed;
  inset: 0;
  z-index: 40;
  pointer-events: none;
}
.layer {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
  pointer-events: none;
}
.top-left {
  position: absolute;
  left: 24px;
  top: 24px;
  width: 340px;
  gap: 10px;
}
.top-right {
  position: absolute;
  right: 24px;
  top: 24px;
  width: 300px;
  gap: 10px;
}
</style>
