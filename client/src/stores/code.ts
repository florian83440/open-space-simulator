import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { REPO_FILES } from '@/data/apps/repo'

export interface Commit {
  hash: string
  author: string
  at: string
  message: string
}

/** Espace de travail VS Code : fichiers du dépôt, onglets ouverts, modifications non commitées. */
export const useCodeStore = defineStore('code', () => {
  const files = ref<Record<string, string>>({ ...REPO_FILES })
  const committed = ref<Record<string, string>>({ ...REPO_FILES })
  const openTabs = ref<string[]>(['src/cart.js'])
  const active = ref<string | null>('src/cart.js')
  /** Onglets modifiés mais pas enregistrés (Ctrl+S). */
  const dirty = ref<Record<string, string>>({})

  const modified = computed(() => Object.keys(files.value).filter((f) => files.value[f] !== committed.value[f]))

  function open(path: string) {
    if (!openTabs.value.includes(path)) openTabs.value.push(path)
    active.value = path
  }

  function close(path: string) {
    const i = openTabs.value.indexOf(path)
    if (i < 0) return
    openTabs.value.splice(i, 1)
    delete dirty.value[path]
    if (active.value === path) active.value = openTabs.value[Math.min(i, openTabs.value.length - 1)] ?? null
  }

  /** Contenu affiché dans l'éditeur (brouillon si non enregistré). */
  function content(path: string) {
    return dirty.value[path] ?? files.value[path] ?? ''
  }

  function edit(path: string, text: string) {
    if (text === files.value[path]) delete dirty.value[path]
    else dirty.value[path] = text
  }

  function save(path: string) {
    const d = dirty.value[path]
    if (d === undefined) return
    files.value[path] = d
    delete dirty.value[path]
  }

  /** Historique git (plus récent en premier). */
  const log = ref<Commit[]>([
    { hash: 'a91c3e2', author: 'Karim Benali', at: 'Ven. 17:41', message: 'feat(panier): code promo PROMO10' },
    { hash: 'f04b7d9', author: 'Karim Benali', at: 'Ven. 11:12', message: 'feat(api): sauvegarde du panier côté serveur' },
    { hash: '33de510', author: 'Julie Roux', at: 'Jeu. 15:03', message: 'test(panier): total TTC avec remise' },
    { hash: '7b2a0c4', author: 'Karim Benali', at: 'Mer. 10:27', message: 'chore: initialisation du projet' },
  ])

  function commit(message: string, author: string, at: string) {
    if (!modified.value.length || !message.trim()) return false
    committed.value = { ...files.value }
    const hash = Math.random().toString(16).slice(2, 9).padEnd(7, '0')
    log.value.unshift({ hash, author, at, message: message.trim() })
    return true
  }

  return { files, committed, openTabs, active, dirty, modified, log, open, close, content, edit, save, commit }
})
