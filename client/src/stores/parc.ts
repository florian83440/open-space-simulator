import { defineStore } from 'pinia'
import { ref } from 'vue'
import { seedParc } from '@/data/parc'
import type { AssetRecord } from '@/logic/fieldwork'

/**
 * Parc informatique (fiches GLPI) : ce que dit la documentation. Le matériel réel peut être ailleurs
 * (stores/fieldwork.ts) : c'est au technicien de tenir les fiches à jour après chaque intervention.
 */
export const useParcStore = defineStore('parc', () => {
  const records = ref<AssetRecord[]>(seedParc())
  const find = (id: string) => records.value.find((r) => r.id === id)

  function update(id: string, patch: Partial<Pick<AssetRecord, 'status' | 'user' | 'location' | 'comment'>>) {
    const r = find(id)
    if (r) Object.assign(r, patch)
  }

  return { records, find, update }
})
