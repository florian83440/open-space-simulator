<script setup lang="ts">
import { computed } from 'vue'
import { HOTBAR_SIZE, ITEMS, type ItemId } from '@/data/items'
import { useGameStore } from '@/stores/game'
import { useInventoryStore } from '@/stores/inventory'
import Icon from './Icon.vue'
import { useSettingsStore } from '@/stores/settings'

const settings = useSettingsStore()

const game = useGameStore()
const inv = useInventoryStore()

const slots = computed(() =>
  Array.from({ length: HOTBAR_SIZE }, (_, i) => {
    const id = inv.itemAt(i)
    const item = id ? ITEMS[id] : null
    const qty = id && item?.stackable ? inv.qty(id) : null
    // Le portable ne s'ouvre qu'assis ; un café épuisé est grisé.
    const off = (id === 'laptop' && !game.seat) || qty === 0
    const on = (id === 'laptop' && game.pcOpen && game.device === 'laptop') || (id === 'phone' && game.phoneOpen)
    return { i, id, item, qty, off, on }
  }),
)

/** Même logique que les touches (le moteur écoute le clavier ; ici on simule la touche). */
function press(key: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }))
}

function onDrop(slot: number, e: DragEvent) {
  const id = e.dataTransfer?.getData('text/x-oss-item') as ItemId | ''
  if (id && id in ITEMS) inv.assign(slot, id)
}
function onDrag(id: ItemId | null, e: DragEvent) {
  if (id) e.dataTransfer?.setData('text/x-oss-item', id)
}
</script>

<template>
  <div class="apanel row hotbar">
    <div class="row" style="gap: 8px">
      <button
        v-for="s in slots"
        :key="s.i"
        class="slot"
        :class="{ active: s.i === inv.activeSlot, off: s.off, on: s.on }"
        :title="s.item ? `${s.item.name} — ${settings.text(s.item.use)} (touche ${s.i + 1})` : `Emplacement vide (touche ${s.i + 1}) : glisse un objet du sac ici`"
        :draggable="!!s.id"
        @click="press(String(s.i + 1))"
        @dragstart="onDrag(s.id, $event)"
        @dragover.prevent
        @drop.prevent="onDrop(s.i, $event)"
        @contextmenu.prevent="inv.clearSlot(s.i)"
      >
        <span class="k">{{ s.i + 1 }}</span>
        <template v-if="s.item">
          <span class="g" :style="{ color: s.item.tint }"><Icon :name="s.item.icon" :size="22" /></span>
          <span class="n">{{ s.item.name }}</span>
          <span v-if="s.qty !== null" class="q">x{{ s.qty }}</span>
        </template>
        <span v-else class="n empty">Vide</span>
      </button>
    </div>
    <button class="btn" :class="{ on: game.inventoryOpen }" aria-label="Ouvrir le sac" @click="press('i')">
      <Icon name="bag" :size="18" />Sac <span class="akbd">{{ settings.label('bag') }}</span>
    </button>
  </div>
</template>

<style scoped>
.hotbar {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  gap: 8px;
  padding: 8px;
  z-index: 3;
}
.slot {
  position: relative;
  width: 60px;
  height: 60px;
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid transparent;
  color: var(--ath-text);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  cursor: pointer;
  padding: 0;
}
.slot:hover {
  background: rgba(255, 255, 255, 0.1);
}
.slot.active {
  border-color: var(--ath-accent);
}
.slot.on {
  background: rgba(245, 184, 61, 0.25);
}
.slot.off .g,
.slot.off .n {
  opacity: 0.45;
}
.k {
  position: absolute;
  left: 5px;
  top: 3px;
  font-size: 10px;
  color: var(--ath-muted);
}
.q {
  position: absolute;
  right: 5px;
  top: 3px;
  font-size: 10px;
  font-weight: 700;
}
.g {
  display: flex;
}
.n {
  font-size: 10px;
  color: #c9ced4;
}
.n.empty {
  color: var(--ath-dim);
}
.btn {
  height: 60px;
  padding: 0 14px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  background: rgba(255, 255, 255, 0.06);
  color: var(--ath-text);
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  cursor: pointer;
}
.btn.on {
  background: rgba(245, 184, 61, 0.25);
}
</style>
