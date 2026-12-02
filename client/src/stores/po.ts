import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { FRAGMENT_TYPES, PO_BACKLOG_SETS, PO_STORY_SETS, type FragmentType } from '@/data/quests/po'
import { NoRepeatDeck, shuffle } from '@/logic/random'
import {
  isStoryComplete,
  scoreBacklog,
  scoreStories,
  type BacklogScore,
  type StoriesScore,
  type StoryDraft,
} from '@/logic/po'
import { useGameStore } from './game'

const STORY_COUNT = 3
const emptyStories = (): StoryDraft[] =>
  Array.from({ length: STORY_COUNT }, () => ({ role: null, action: null, benefit: null }))

/** Mini-jeu Product Owner : atelier user stories + priorisation du backlog. */
export const usePoStore = defineStore('po', () => {
  const game = useGameStore()

  // Tirage sans remise (non réactif : seul l'indice courant l'est).
  const storyDeck = new NoRepeatDeck(PO_STORY_SETS.length)
  const backlogDeck = new NoRepeatDeck(PO_BACKLOG_SETS.length)

  const tab = ref<'stories' | 'backlog'>('stories')

  // --- Atelier user stories ---
  const storyIdx = ref(storyDeck.current)
  const storySet = computed(() => PO_STORY_SETS[storyIdx.value]!)
  const stories = ref<StoryDraft[]>(emptyStories())
  const selected = ref<{ type: FragmentType; id: string } | null>(null)
  const storiesResult = ref<StoriesScore | { msg: string } | null>(null)
  const storiesDone = ref(false)

  const fragmentText = computed(() => {
    const m: Record<string, string> = {}
    for (const k of FRAGMENT_TYPES) for (const f of storySet.value[k]) m[f.id] = f.t
    return m
  })

  /** Pièces encore disponibles (celles déjà posées dans une story disparaissent de la réserve). */
  const pools = computed(() => {
    const placed = new Set<string>()
    for (const st of stories.value) for (const k of FRAGMENT_TYPES) if (st[k]) placed.add(st[k]!)
    const free = (k: FragmentType) => storySet.value[k].filter((f) => !placed.has(f.id))
    return { role: free('role'), action: free('action'), benefit: free('benefit') }
  })

  function pick(type: FragmentType, id: string) {
    selected.value = selected.value?.id === id ? null : { type, id }
  }

  /** Clic sur un emplacement : le vide s'il est rempli, sinon y pose la pièce sélectionnée du bon type. */
  function clickSlot(i: number, type: FragmentType) {
    const st = stories.value[i]!
    if (st[type]) {
      st[type] = null
      storiesResult.value = null
      return
    }
    if (selected.value?.type === type) {
      st[type] = selected.value.id
      selected.value = null
      storiesResult.value = null
    }
  }

  function validateStories() {
    if (!stories.value.every(isStoryComplete)) {
      storiesResult.value = { msg: "Complète d'abord les 3 user stories." }
      return
    }
    const res = scoreStories(stories.value, storySet.value.valid)
    storiesResult.value = res
    // Les points ne sont gagnés qu'à la première validation d'une quête.
    if (!storiesDone.value) {
      game.addPoints(res.pts)
      storiesDone.value = true
    }
  }

  function nextStory() {
    storyIdx.value = storyDeck.next()
    stories.value = emptyStories()
    selected.value = null
    storiesResult.value = null
    storiesDone.value = false
  }

  // --- Priorisation du backlog ---
  const backlogIdx = ref(backlogDeck.current)
  const backlogSet = computed(() => PO_BACKLOG_SETS[backlogIdx.value]!)
  const order = ref<string[]>(shuffle(backlogSet.value.items.map((b) => b.id)))
  const backlogResult = ref<BacklogScore | null>(null)
  const backlogDone = ref(false)

  function itemText(id: string) {
    return backlogSet.value.items.find((b) => b.id === id)?.t ?? ''
  }

  function swap(i: number, j: number) {
    const o = order.value
    if (i < 0 || j < 0 || i >= o.length || j >= o.length) return
    ;[o[i], o[j]] = [o[j]!, o[i]!]
    backlogResult.value = null
  }
  const moveUp = (i: number) => swap(i, i - 1)
  const moveDown = (i: number) => swap(i, i + 1)

  function validateBacklog() {
    const items = backlogSet.value.items
    const res = scoreBacklog(order.value, (id) => items.find((b) => b.id === id)!.v)
    backlogResult.value = res
    if (!backlogDone.value) {
      game.addPoints(res.pts)
      backlogDone.value = true
    }
  }

  function nextBacklog() {
    backlogIdx.value = backlogDeck.next()
    order.value = shuffle(backlogSet.value.items.map((b) => b.id))
    backlogResult.value = null
    backlogDone.value = false
  }

  return {
    tab,
    storySet, stories, selected, storiesResult, storiesDone, fragmentText, pools,
    pick, clickSlot, validateStories, nextStory,
    backlogSet, order, backlogResult, backlogDone, itemText, moveUp, moveDown, validateBacklog, nextBacklog,
  }
})
