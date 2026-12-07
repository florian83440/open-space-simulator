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

/** Modification d'un fichier par rapport à main : ajouté, modifié ou supprimé. */
export type ChangeKind = 'A' | 'M' | 'D'

const EXTENSIONS = ['php', 'json', 'md', 'sql', 'txt', 'xml', 'yml', 'yaml', 'env', 'js', 'css', 'html']

/**
 * Chemin de fichier accepté dans le dépôt (relatif, dossiers séparés par « / ») : null s'il est valide,
 * sinon le message de l'éditeur.
 */
export function checkPath(path: string, existing: Record<string, string>): string | null {
  const p = path.trim()
  if (!p) return 'Indiquez un nom de fichier.'
  if (p.startsWith('/') || p.split('/').some((s) => s === '' || s === '.' || s === '..')) return `« ${p} » n’est pas un chemin valide dans le dépôt.`
  if (!/^[A-Za-z0-9_./-]+$/.test(p)) return 'Lettres sans accent, chiffres, « _ », « - », « . » et « / » uniquement.'
  const ext = p.includes('.') ? p.split('.').pop()!.toLowerCase() : ''
  if (!EXTENSIONS.includes(ext) && !p.split('/').pop()!.startsWith('.')) return `Extension « .${ext || '?'} » non prise en charge (ex. .php, .json, .md, .sql).`
  if (p in existing) return `Un fichier « ${p} » existe déjà.`
  if (Object.keys(existing).some((f) => f.startsWith(`${p}/`))) return `« ${p} » est déjà un dossier.`
  return null
}

/** Contenu de départ d'un nouveau fichier. */
export function starter(path: string): string {
  if (path.endsWith('.php')) return '<?php\n\n'
  if (path.endsWith('.json')) return '{\n}\n'
  return ''
}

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

  /** Fichiers ajoutés, modifiés ou supprimés par rapport à main (à valider). */
  const changes = computed(() => {
    const out: Record<string, ChangeKind> = {}
    for (const f of Object.keys(files.value)) if (files.value[f] !== committed.value[f]) out[f] = f in committed.value ? 'M' : 'A'
    for (const f of Object.keys(committed.value)) if (!(f in files.value)) out[f] = 'D'
    return out
  })
  const modified = computed(() => Object.keys(changes.value).sort())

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

  /** Nouveau fichier (enregistré vide, à valider ensuite) : null si créé, sinon le message d'erreur. */
  function create(path: string): string | null {
    const p = path.trim()
    const err = checkPath(p, files.value)
    if (err) return err
    files.value[p] = starter(p)
    open(p)
    return null
  }

  /** Renomme ou déplace un fichier (brouillon et onglet suivent). */
  function rename(from: string, to: string): string | null {
    const p = to.trim()
    if (p === from) return null
    if (!(from in files.value)) return `Fichier introuvable : ${from}`
    const err = checkPath(p, files.value)
    if (err) return err
    files.value[p] = files.value[from]!
    delete files.value[from]
    if (from in dirty.value) {
      dirty.value[p] = dirty.value[from]!
      delete dirty.value[from]
    }
    openTabs.value = openTabs.value.map((t) => (t === from ? p : t))
    if (active.value === from) active.value = p
    return null
  }

  /** Supprime un fichier de la copie de travail (la suppression part au prochain commit). */
  function remove(path: string) {
    if (!(path in files.value)) return
    close(path)
    delete files.value[path]
  }

  /** Annule les modifications d'un fichier (retour à la version de main). */
  function discard(path: string) {
    delete dirty.value[path]
    if (path in committed.value) files.value[path] = committed.value[path]!
    else remove(path)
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
   * `null` supprime le fichier.
   */
  function commitFiles(changes: Record<string, string | null>, message: string, author: string, at: string) {
    const next = { ...committed.value }
    for (const [path, text] of Object.entries(changes)) {
      const untouched = files.value[path] === committed.value[path]
      if (text === null) {
        delete next[path]
        if (untouched) delete files.value[path]
        continue
      }
      next[path] = text
      if (untouched || !(path in files.value)) files.value[path] = text
    }
    committed.value = next
    const hash = newHash()
    log.value.unshift({ hash, author, at, message })
    return hash
  }

  return {
    files, committed, openTabs, active, dirty, changes, modified, log, open, close, content, workingCopy, edit, save, create, rename, remove, discard, commit,
    commitFiles,
  }
})
