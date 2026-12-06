import type { IconName } from './icons'

export type ItemId = 'laptop' | 'phone' | 'badge' | 'coffee'

export interface Item {
  id: ItemId
  name: string
  icon: IconName
  /** Teinte de l'icône dans la barre rapide et le sac. */
  tint: string
  stackable: boolean
  /** Quantité max (objets empilables). */
  max?: number
  /** Ce que fait la touche, pour l'info-bulle. */
  use: string
}

export const ITEMS: Record<ItemId, Item> = {
  laptop: { id: 'laptop', name: 'Portable', icon: 'laptop', tint: '#93C5FD', stackable: false, use: 'Ouvrir le portable (assis seulement)' },
  phone: { id: 'phone', name: 'Téléphone', icon: 'phone', tint: '#E8EAED', stackable: false, use: 'Sortir le téléphone (aussi touche [[phone]])' },
  badge: { id: 'badge', name: 'Badge', icon: 'badge', tint: '#4ADE80', stackable: false, use: 'Voir les accès du badge' },
  coffee: { id: 'coffee', name: 'Café', icon: 'coffee', tint: '#F5B83D', stackable: true, max: 3, use: 'Boire un café : +25 énergie (recharge à la cafétéria)' },
}

export const BAG_SIZE = 18
export const HOTBAR_SIZE = 6
