import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { BAG_SIZE, HOTBAR_SIZE, ITEMS, type ItemId } from '@/data/items'

export interface BagSlot {
  id: ItemId
  qty?: number
}

/**
 * Inventaire du joueur : le sac (18 emplacements) et la barre rapide (6 touches) qui référence des
 * objets du sac. Les effets des objets sont appliqués par le moteur (portable) et `useItem` (le reste).
 */
export const useInventoryStore = defineStore('inventory', () => {
  const bag = ref<(BagSlot | null)[]>(
    Array.from({ length: BAG_SIZE }, (_, i) =>
      [{ id: 'laptop' }, { id: 'phone' }, { id: 'badge' }, { id: 'coffee', qty: 2 }][i] as BagSlot | undefined ?? null,
    ),
  )
  const hotbar = ref<(ItemId | null)[]>(['laptop', 'phone', 'badge', 'coffee', null, null].slice(0, HOTBAR_SIZE) as (ItemId | null)[])
  const activeSlot = ref(0)

  const used = computed(() => bag.value.filter(Boolean).length)

  function entry(id: ItemId) {
    return bag.value.find((s) => s?.id === id) ?? null
  }
  /** Quantité possédée (1 pour un objet non empilable, 0 si absent). */
  function qty(id: ItemId): number {
    const s = entry(id)
    if (!s) return 0
    return ITEMS[id].stackable ? (s.qty ?? 0) : 1
  }
  /** Objet de la touche (index 0..5), s'il est encore dans le sac. */
  function itemAt(slot: number): ItemId | null {
    const id = hotbar.value[slot] ?? null
    return id && entry(id) ? id : null
  }
  function select(slot: number): ItemId | null {
    if (slot < 0 || slot >= HOTBAR_SIZE) return null
    activeSlot.value = slot
    return itemAt(slot)
  }
  /** Assigne un objet du sac à une touche ; s'il était déjà sur une autre touche, les deux échangent. */
  function assign(slot: number, id: ItemId) {
    if (!entry(id) || slot < 0 || slot >= HOTBAR_SIZE) return
    const from = hotbar.value.indexOf(id)
    if (from >= 0) hotbar.value[from] = hotbar.value[slot] ?? null
    hotbar.value[slot] = id
  }
  function clearSlot(slot: number) {
    hotbar.value[slot] = null
  }
  /** Consomme une unité d'un objet empilable ; faux s'il n'en reste plus. */
  function consume(id: ItemId): boolean {
    const s = entry(id)
    if (!s || !s.qty) return false
    s.qty--
    return true
  }
  /** Remplit un objet empilable à son maximum (ajoute l'entrée au sac au besoin). */
  function refill(id: ItemId): boolean {
    const max = ITEMS[id].max ?? 1
    const s = entry(id)
    if (s) {
      if ((s.qty ?? 0) >= max) return false
      s.qty = max
      return true
    }
    const free = bag.value.indexOf(null)
    if (free < 0) return false
    bag.value[free] = { id, qty: max }
    return true
  }

  return { bag, hotbar, activeSlot, used, qty, itemAt, select, assign, clearSlot, consume, refill }
})
