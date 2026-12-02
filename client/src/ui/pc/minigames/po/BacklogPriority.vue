<script setup lang="ts">
import { usePoStore } from '@/stores/po'

const po = usePoStore()
</script>

<template>
  <div class="wpad">
    <div class="brief">
      <b>{{ po.backlogSet.brief }}</b> Classe du <b>plus prioritaire (en haut)</b> au moins prioritaire, selon la
      valeur métier. Aucune indication : à toi de juger.
    </div>

    <div class="list">
      <div v-for="(id, i) in po.order" :key="id" class="item">
        <span class="rank">{{ i + 1 }}</span>
        <span class="text">{{ po.itemText(id) }}</span>
        <span class="arrows">
          <button :disabled="i === 0" @click="po.moveUp(i)">▲</button>
          <button :disabled="i === po.order.length - 1" @click="po.moveDown(i)">▼</button>
        </span>
      </div>
    </div>

    <div class="wact">
      <button class="valid" @click="po.validateBacklog()">Valider</button>
      <span v-if="po.backlogResult" class="res">
        {{ po.backlogResult.good }} / {{ po.backlogResult.tot }} paires bien ordonnées · +{{ po.backlogResult.pts }} pts
      </span>
      <button v-if="po.backlogDone" class="next" @click="po.nextBacklog()">Nouvelle quête ›</button>
    </div>
  </div>
</template>

<style scoped>
.list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 14px;
}
.item {
  display: flex;
  align-items: center;
  gap: 11px;
  background: #f6f8fb;
  border: 1px solid #e3e8ef;
  border-radius: 7px;
  padding: 9px 11px;
}
.rank {
  width: 24px;
  height: 24px;
  flex: none;
  display: grid;
  place-items: center;
  background: #12b5a6;
  color: #042b27;
  border-radius: 5px;
  font-weight: 800;
  font-size: 0.8rem;
}
.text {
  flex: 1;
  font-size: 0.84rem;
  font-weight: 600;
  color: #1b2430;
}
.arrows {
  display: flex;
  gap: 4px;
}
.arrows button {
  width: 28px;
  height: 26px;
  border: 1px solid #d6dce6;
  background: #fff;
  border-radius: 5px;
  cursor: pointer;
  color: #44506a;
}
.arrows button:disabled {
  opacity: 0.3;
  cursor: default;
}
</style>
