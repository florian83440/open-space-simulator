<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { startGame } from '@/game/engine'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let stop: (() => void) | null = null

onMounted(() => {
  stop = startGame(canvas.value!)
})
onBeforeUnmount(() => stop?.())
</script>

<template>
  <canvas ref="canvas" class="render" />
</template>

<style scoped>
.render {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  outline: none;
  cursor: none;
}
</style>
