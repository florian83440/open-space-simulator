<script setup lang="ts">
import { computed } from 'vue'
import { initials } from '@/data/people'

const props = withDefaults(defineProps<{ name: string; color: string; size?: number }>(), { size: 28 })
const text = computed(() => initials(props.name))
</script>

<template>
  <span
    class="avatar"
    :title="name"
    :style="{ width: size + 'px', height: size + 'px', background: color, fontSize: size * 0.4 + 'px' }"
  >{{ text }}</span>
</template>

<style scoped>
.avatar {
  display: inline-grid;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  font-weight: 600;
  flex: none;
  letter-spacing: 0.02em;
  user-select: none;
}
</style>
