<script setup lang="ts">
import { computed } from 'vue'
import type { FragmentType } from '@/data/quests/po'
import { usePoStore } from '@/stores/po'

const po = usePoStore()

const POOL_ROWS: { type: FragmentType; label: string }[] = [
  { type: 'role', label: 'Rôles' },
  { type: 'action', label: 'Actions' },
  { type: 'benefit', label: 'Bénéfices' },
]
const PLACEHOLDER: Record<FragmentType, string> = { role: 'rôle', action: 'action', benefit: 'bénéfice' }

/** Emplacement vide qui accepte la pièce sélectionnée. */
const isHot = (filled: string | null, type: FragmentType) => !filled && po.selected?.type === type

const resultText = computed(() => {
  const r = po.storiesResult
  if (!r) return ''
  return 'msg' in r ? r.msg : `${r.ok} / 3 cohérentes · +${r.pts} pts`
})
</script>

<template>
  <div class="wpad">
    <div class="brief">
      Brief client — <b>{{ po.storySet.brief }}</b> Compose <b>3 user stories cohérentes</b>. Toutes les pièces ne
      servent pas : à toi de choisir les bonnes.
    </div>

    <div class="stories">
      <div v-for="(st, i) in po.stories" :key="i" class="story">
        <span class="lab">En tant que</span>
        <span class="slot role" :class="{ full: st.role, hot: isHot(st.role, 'role') }" @click="po.clickSlot(i, 'role')">
          {{ st.role ? po.fragmentText[st.role] : PLACEHOLDER.role }}
        </span>
        <span class="lab">, je veux</span>
        <span class="slot action" :class="{ full: st.action, hot: isHot(st.action, 'action') }" @click="po.clickSlot(i, 'action')">
          {{ st.action ? po.fragmentText[st.action] : PLACEHOLDER.action }}
        </span>
        <span class="slot benefit" :class="{ full: st.benefit, hot: isHot(st.benefit, 'benefit') }" @click="po.clickSlot(i, 'benefit')">
          {{ st.benefit ? po.fragmentText[st.benefit] : PLACEHOLDER.benefit }}
        </span>
      </div>
    </div>

    <div class="pool">
      <div v-for="row in POOL_ROWS" :key="row.type" class="prow">
        <span class="pt">{{ row.label }}</span>
        <button
          v-for="f in po.pools[row.type]"
          :key="f.id"
          class="frag"
          :class="[row.type, { sel: po.selected?.id === f.id }]"
          @click="po.pick(row.type, f.id)"
        >
          {{ f.t }}
        </button>
      </div>
    </div>

    <div class="wact">
      <button class="valid" @click="po.validateStories()">Valider</button>
      <span v-if="resultText" class="res">{{ resultText }}</span>
      <button v-if="po.storiesDone" class="next" @click="po.nextStory()">Nouvelle quête ›</button>
    </div>
  </div>
</template>

<style scoped>
.stories {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}
.story {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  background: #f6f8fb;
  border: 1px solid #e3e8ef;
  border-radius: 7px;
  padding: 9px 11px;
  font-size: 0.82rem;
  line-height: 1.7;
}
.lab {
  color: #6b7689;
}
.slot {
  min-width: 88px;
  text-align: center;
  border: 1px dashed #b7c0cf;
  border-radius: 5px;
  padding: 2px 9px;
  cursor: pointer;
  color: #8a94a6;
  font-weight: 600;
}
.slot.full {
  border-style: solid;
  color: #fff;
}
.slot.role.full {
  background: #9333ea;
  border-color: #9333ea;
}
.slot.action.full {
  background: #2b6cb0;
  border-color: #2b6cb0;
}
.slot.benefit.full {
  background: #0e9f6e;
  border-color: #0e9f6e;
}
.slot.hot {
  border-color: #12b5a6;
  box-shadow: 0 0 0 2px #12b5a688;
  color: #0e7f74;
}
.pool {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 14px;
}
.prow {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.pt {
  width: 74px;
  font-size: 0.66rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
  font-weight: 700;
}
.frag {
  border: 1px solid #d6dce6;
  border-radius: 999px;
  padding: 4px 11px;
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
  background: #fff;
  color: #2d3748;
}
.frag.role {
  border-left: 3px solid #9333ea;
}
.frag.action {
  border-left: 3px solid #2b6cb0;
}
.frag.benefit {
  border-left: 3px solid #0e9f6e;
}
.frag.sel {
  box-shadow: 0 0 0 2px #12b5a6;
  border-color: #12b5a6;
}
</style>
