<script setup lang="ts">
import DOMPurify from 'dompurify'
import { computed, nextTick, ref } from 'vue'
import { useClockStore } from '@/stores/clock'
import { useDocsStore, type DocPage } from '@/stores/docs'
import { useGameStore } from '@/stores/game'
import Icon from '../../../Icon.vue'
import Avatar from '../common/Avatar.vue'
import { stamp } from '../common/format'

const docs = useDocsStore()
const game = useGameStore()
const clock = useClockStore()
const me = computed(() => game.me)

const currentId = ref('home')
const page = computed(() => docs.find(currentId.value))
/** Les pages sont écrites par d'autres joueurs (partie en ligne) : HTML nettoyé avant affichage. */
const safeHtml = computed(() => DOMPurify.sanitize(page.value?.html ?? ''))
const editing = ref(false)
const draftTitle = ref('')
const body = ref<HTMLElement>()
const collapsed = ref<Record<string, boolean>>({})

const children = (parent: string | null) => docs.pages.filter((p) => p.parent === parent)
/** Arbre aplati (profondeur) pour l'affichage dans la barre latérale. */
const tree = computed(() => {
  const out: { page: DocPage; depth: number; hasKids: boolean }[] = []
  const walk = (parent: string | null, depth: number) => {
    for (const p of children(parent)) {
      const hasKids = children(p.id).length > 0
      out.push({ page: p, depth, hasKids })
      if (!collapsed.value[p.id]) walk(p.id, depth + 1)
    }
  }
  walk(null, 0)
  return out
})
const crumbs = computed(() => {
  const out: DocPage[] = []
  let p = page.value
  while (p) {
    out.unshift(p)
    p = p.parent ? docs.find(p.parent) : undefined
  }
  return out
})

function go(id: string) {
  if (editing.value) save()
  currentId.value = id
}

async function edit() {
  if (!page.value) return
  draftTitle.value = page.value.title
  editing.value = true
  await nextTick()
  body.value!.innerHTML = safeHtml.value
  body.value!.focus()
}
function save() {
  if (!page.value || !body.value) return
  docs.save(page.value.id, draftTitle.value, body.value.innerHTML, me.value.name, stamp(clock.minutes))
  editing.value = false
}
function cancel() {
  editing.value = false
}
async function createChild() {
  const p = await docs.create(page.value?.id ?? 'home', me.value.name, stamp(clock.minutes))
  if (page.value) collapsed.value[page.value.id] = false
  currentId.value = p.id
  await edit()
}

// Commandes d'édition natives du navigateur (contenteditable).
function cmd(name: string, value?: string) {
  document.execCommand(name, false, value)
  body.value?.focus()
}
const TOOLS: { label: string; title: string; run: () => void }[] = [
  { label: 'T', title: 'Paragraphe', run: () => cmd('formatBlock', 'p') },
  { label: 'H2', title: 'Titre', run: () => cmd('formatBlock', 'h2') },
  { label: 'H3', title: 'Sous-titre', run: () => cmd('formatBlock', 'h3') },
  { label: 'B', title: 'Gras', run: () => cmd('bold') },
  { label: 'I', title: 'Italique', run: () => cmd('italic') },
  { label: '•', title: 'Liste à puces', run: () => cmd('insertUnorderedList') },
  { label: '1.', title: 'Liste numérotée', run: () => cmd('insertOrderedList') },
  { label: '</>', title: 'Code', run: () => cmd('formatBlock', 'pre') },
]
</script>

<template>
  <div class="conf">
    <header class="top">
      <span class="logo"><Icon name="book" :size="16" /></span>
      <b>Confluence</b>
      <nav><span>Accueil</span><span>Récent</span><span class="on">Espaces</span><span>Équipes</span></nav>
      <button class="create" @click="createChild">+ Créer</button>
      <span class="spacer" />
      <label class="search"><Icon name="search" :size="14" /><input placeholder="Rechercher" /></label>
      <Avatar :name="me.name" :color="me.color" :size="28" />
    </header>
    <div class="main">
      <aside class="side">
        <div class="space"><span class="sav">TS</span><b>Projet TechShop</b></div>
        <div class="group">Contenu <button title="Créer une page" @click="createChild">+</button></div>
        <div
          v-for="n in tree"
          :key="n.page.id"
          class="node"
          :class="{ on: n.page.id === currentId }"
          :style="{ paddingLeft: 8 + n.depth * 14 + 'px' }"
          @click="go(n.page.id)"
        >
          <span class="tw" @click.stop="n.hasKids && (collapsed[n.page.id] = !collapsed[n.page.id])">{{
            n.hasKids ? (collapsed[n.page.id] ? '›' : '⌄') : ''
          }}</span>
          <Icon name="doc" :size="14" />{{ n.page.title }}
        </div>
      </aside>
      <section v-if="page" class="content">
        <div class="bar">
          <span class="crumbs">
            <template v-for="(c, k) in crumbs" :key="c.id"><span class="crumb" @click="go(c.id)">{{ c.title }}</span><span v-if="k < crumbs.length - 1"> / </span></template>
          </span>
          <span class="spacer" />
          <template v-if="editing">
            <button class="ghost" @click="cancel">Fermer</button>
            <button class="primary" @click="save">Publier</button>
          </template>
          <template v-else>
            <button class="ghost" title="Modifier" @click="edit"><Icon name="draft" :size="14" /> Modifier</button>
            <button class="ghost" @click="createChild">+ Sous-page</button>
          </template>
        </div>
        <div v-if="editing" class="toolbar">
          <button v-for="t in TOOLS" :key="t.title" :title="t.title" @mousedown.prevent="t.run()">{{ t.label }}</button>
        </div>
        <article>
          <input v-if="editing" v-model="draftTitle" class="title-input" placeholder="Titre de la page" />
          <h1 v-else>{{ page.title }}</h1>
          <div class="meta">
            <Avatar :name="page.author" :color="'#626f86'" :size="20" />
            Par {{ page.author }} · Dernière modification : {{ page.updatedAt }}
          </div>
          <div v-if="editing" ref="body" class="doc editable" contenteditable="true" />
          <!-- Contenu local (graine + éditions du joueur) ; à nettoyer avec DOMPurify en V4. -->
          <div v-else class="doc" v-html="safeHtml" />
        </article>
      </section>
    </div>
  </div>
</template>

<style scoped>
.conf {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;
  color: #172b4d;
  font-family: -apple-system, 'Segoe UI', system-ui, sans-serif;
  font-size: 0.82rem;
}
.top {
  height: 50px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 14px;
  border-bottom: 1px solid #dfe1e6;
  flex: none;
}
.logo {
  width: 26px;
  height: 26px;
  background: #1868db;
  color: #fff;
  border-radius: 5px;
  display: grid;
  place-items: center;
}
nav {
  display: flex;
  gap: 2px;
  margin-left: 8px;
}
nav span {
  padding: 6px 10px;
  color: #44546f;
  font-weight: 500;
}
nav span.on {
  color: #0c66e4;
  box-shadow: inset 0 -3px 0 #0c66e4;
}
.create,
.primary {
  background: #0c66e4;
  color: #fff;
  border: none;
  border-radius: 3px;
  padding: 6px 12px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.spacer {
  flex: 1;
}
.search {
  display: flex;
  align-items: center;
  gap: 6px;
  border: 1px solid #dfe1e6;
  border-radius: 3px;
  padding: 0 8px;
  height: 30px;
  color: #626f86;
}
.search input {
  border: none;
  outline: none;
  font: inherit;
  width: 150px;
}
.main {
  flex: 1;
  display: flex;
  min-height: 0;
}
.side {
  width: 250px;
  flex: none;
  background: #f7f8f9;
  border-right: 1px solid #dfe1e6;
  padding: 12px 8px;
  overflow: auto;
}
.space {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 6px 12px;
}
.sav {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  background: #e2b203;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 0.7rem;
}
.group {
  display: flex;
  justify-content: space-between;
  font-size: 0.7rem;
  font-weight: 700;
  color: #626f86;
  padding: 8px 8px 4px;
}
.group button {
  border: none;
  background: none;
  cursor: pointer;
  color: #44546f;
  font-size: 1rem;
  line-height: 1;
}
.node {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 3px;
  cursor: pointer;
  color: #44546f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.node:hover {
  background: #ebecf0;
}
.node.on {
  background: #e9f2ff;
  color: #0c66e4;
  font-weight: 600;
}
.tw {
  width: 10px;
  flex: none;
  text-align: center;
}
.content {
  flex: 1;
  min-width: 0;
  overflow: auto;
}
.bar {
  position: sticky;
  top: 0;
  background: #fff;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 24px;
  z-index: 1;
}
.crumbs {
  color: #626f86;
}
.crumb {
  cursor: pointer;
}
.crumb:hover {
  text-decoration: underline;
}
.ghost {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #f1f2f4;
  border: none;
  border-radius: 3px;
  padding: 6px 10px;
  font: inherit;
  color: #44546f;
  cursor: pointer;
}
.toolbar {
  position: sticky;
  top: 50px;
  display: flex;
  gap: 2px;
  padding: 4px 24px;
  border-top: 1px solid #dfe1e6;
  border-bottom: 1px solid #dfe1e6;
  background: #fff;
  z-index: 1;
}
.toolbar button {
  min-width: 30px;
  height: 28px;
  border: none;
  background: none;
  border-radius: 3px;
  font: inherit;
  font-weight: 700;
  color: #44546f;
  cursor: pointer;
}
.toolbar button:hover {
  background: #f1f2f4;
}
article {
  max-width: 780px;
  margin: 0 auto;
  padding: 18px 32px 40px;
}
h1,
.title-input {
  font-size: 1.8rem;
  font-weight: 600;
  margin-bottom: 8px;
}
.title-input {
  width: 100%;
  border: none;
  outline: none;
  font-family: inherit;
  color: inherit;
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #626f86;
  margin-bottom: 22px;
}
.doc {
  font-size: 0.92rem;
  line-height: 1.6;
}
.editable {
  min-height: 300px;
  outline: none;
}
.doc :deep(h2) {
  font-size: 1.25rem;
  margin: 18px 0 6px;
}
.doc :deep(h3) {
  font-size: 1.05rem;
  margin: 14px 0 4px;
}
.doc :deep(p) {
  margin: 6px 0;
}
.doc :deep(ul),
.doc :deep(ol) {
  padding-left: 24px;
  margin: 6px 0;
}
.doc :deep(code),
.doc :deep(pre) {
  background: #f1f2f4;
  border-radius: 3px;
  padding: 1px 4px;
  font-family: Consolas, monospace;
  font-size: 0.85em;
}
.doc :deep(pre) {
  padding: 10px;
}
.doc :deep(table) {
  border-collapse: collapse;
  margin: 8px 0;
}
.doc :deep(th),
.doc :deep(td) {
  border: 1px solid #dfe1e6;
  padding: 6px 10px;
  text-align: left;
}
.doc :deep(th) {
  background: #f7f8f9;
}
</style>
