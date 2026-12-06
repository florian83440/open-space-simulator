<script setup lang="ts">
import { BAG_SIZE, ITEMS, type ItemId } from '@/data/items'
import { useInventoryStore } from '@/stores/inventory'
import Icon from './Icon.vue'
import { useSettingsStore } from '@/stores/settings'

const settings = useSettingsStore()

const inv = useInventoryStore()

function onDrag(id: ItemId, e: DragEvent) {
  e.dataTransfer?.setData('text/x-oss-item', id)
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy'
}
/** Touche de la barre rapide où l'objet est rangé (1..6), s'il y en a une. */
function keyOf(id: ItemId): number | null {
  const i = inv.hotbar.indexOf(id)
  return i >= 0 ? i + 1 : null
}
</script>

<template>
  <div class="col inventory">
    <div class="row between">
      <span class="atitle" style="font-size: 18px">Inventaire</span>
      <span class="count">{{ inv.used }} / {{ BAG_SIZE }} emplacements</span>
    </div>
    <div class="grid">
      <div
        v-for="(s, i) in inv.bag"
        :key="i"
        class="cell"
        :class="{ filled: !!s }"
        :draggable="!!s"
        :title="s ? `${ITEMS[s.id].name} — ${settings.text(ITEMS[s.id].use)}` : ''"
        @dragstart="s && onDrag(s.id, $event)"
      >
        <template v-if="s">
          <span v-if="keyOf(s.id)" class="k">{{ keyOf(s.id) }}</span>
          <span :style="{ color: ITEMS[s.id].tint }"><Icon :name="ITEMS[s.id].icon" :size="22" /></span>
          <span class="n">{{ ITEMS[s.id].name }}{{ ITEMS[s.id].stackable ? ` x${s.qty ?? 0}` : '' }}</span>
        </template>
      </div>
    </div>
    <div class="help">Glisse un objet vers la barre rapide pour l'assigner à une touche 1–6 (clic droit sur une touche pour la vider).</div>
  </div>
</template>

<style scoped>
.inventory {
  position: absolute;
  left: 50%;
  bottom: 116px;
  transform: translateX(-50%);
  width: 520px;
  padding: 16px;
  background: var(--ath-panel-strong);
  border: 2px solid var(--ath-accent);
  box-shadow: var(--ath-shadow);
  gap: 12px;
  pointer-events: auto;
  z-index: 4;
}
.count {
  font-size: 12px;
  color: var(--ath-muted);
}
.grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}
.cell {
  position: relative;
  height: 72px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
}
.cell.filled {
  cursor: grab;
}
.cell.filled:hover {
  border-color: var(--ath-accent);
}
.k {
  position: absolute;
  left: 5px;
  top: 3px;
  font-size: 10px;
  color: var(--ath-accent);
}
.n {
  font-size: 10px;
  color: #c9ced4;
  text-align: center;
}
.help {
  font-size: 12px;
  color: var(--ath-muted);
}
</style>
