import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { REPO_FILES } from '@/data/apps/repo'

export interface Commit {
  hash: string
  author: string
  at: string
  message: string
}

const newHash = () => Math.random().toString(16).slice(2, 9).padEnd(7, '0')

/**
 * Dépôt techshop-api (PHP) dans VS Code : fichiers, onglets ouverts, modifications non commitées.
 * Partagé par l'équipe : le Dev y écrit le code, la QA y publie ses recettes (tests/), le PO y
 * fait créer le squelette d'un lot quand la story entre dans le sprint.
 */
export const useCodeStore = defineStore('code', () => {
  const files = ref<Record<string, string>>({ ...REPO_FILES })
  const committed = ref<Record<string, string>>({ ...REPO_FILES })
  const openTabs = ref<string[]>(['src/Panier.php'])
  const active = ref<string | null>('src/Panier.php')
  /** Onglets modifiés mais pas enregistrés (Ctrl+S). */
  const dirty = ref<Record<string, string>>({})

  const modified = computed(() => Object.keys(files.value).filter((f) => files.value[f] !== committed.value[f]))

  function open(path: string) {
    if (!(path in files.value)) return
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

  /** Fichiers tels que l'éditeur les montre (brouillons compris) : pour tester avant d'enregistrer. */
  function workingCopy() {
    return { ...files.value, ...dirty.value }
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
    { hash: 'f04b7d9', author: 'Karim Benali', at: 'Ven. 11:12', message: 'feat(panier): total TTC du panier' },
    { hash: '33de510', author: 'Julie Roux', at: 'Jeu. 15:03', message: 'test(panier): recette TS-44 (total avec remise)' },
    { hash: '7b2a0c4', author: 'Karim Benali', at: 'Mer. 10:27', message: 'chore: initialisation du projet' },
  ])

  /** Valide toutes les modifications enregistrées sur main. */
  function commit(message: string, author: string, at: string) {
    if (!modified.value.length || !message.trim()) return false
    committed.value = { ...files.value }
    log.value.unshift({ hash: newHash(), author, at, message: message.trim() })
    return true
  }

  /**
   * Commit de quelques fichiers seulement (recette de la QA, squelette d'un lot), sans toucher au
   * travail en cours des autres fichiers. Un brouillon ouvert sur le même fichier est conservé.
   */
  function commitFiles(changes: Record<string, string>, message: string, author: string, at: string) {
    const next = { ...committed.value }
    for (const [path, text] of Object.entries(changes)) {
      next[path] = text
      if (files.value[path] === committed.value[path] || !(path in files.value)) files.value[path] = text
    }
    committed.value = next
    const hash = newHash()
    log.value.unshift({ hash, author, at, message })
    return hash
  }

  return { files, committed, openTabs, active, dirty, modified, log, open, close, content, workingCopy, edit, save, commit, commitFiles }
})
