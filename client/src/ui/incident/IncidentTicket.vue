<script setup lang="ts">
import { computed, ref } from 'vue'
import { diagnosisOptions } from '@/logic/network/pannes'
import { useGameStore } from '@/stores/game'
import { useIncidentStore } from '@/stores/incident'

// Ticket GLPI d'un incident réseau (partagé). Support : escalade avec un diagnostic. Admin : prise en
// charge puis clôture après dépannage du switch de production. Score sans jamais de correction.

defineProps<{ compact?: boolean }>()
const game = useGameStore()
const inc = useIncidentStore()
const run = computed(() => inc.current)
const last = computed(() => inc.history[0] ?? null)
const role = computed(() => game.roleId)

const diag = ref<string | null>(null)
const comment = ref('')
const confirming = ref(false)
const busy = ref(false)
const error = ref('')
const options = computed(() => (run.value ? diagnosisOptions(run.value.id) : []))
const takenOver = computed(() => !!run.value?.followups.some((f) => f.role === 'admin'))
const lastPts = ref<number | null>(null)

async function act(fn: () => unknown) {
  busy.value = true
  error.value = ''
  try {
    return await fn()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
async function escalate() {
  if (!diag.value || !comment.value.trim()) return
  if (!confirming.value) return void (confirming.value = true)
  confirming.value = false
  const pts = await act(() => inc.escalate(diag.value!, comment.value))
  if (typeof pts === 'number') lastPts.value = pts
  comment.value = ''
}
async function close() {
  if (!comment.value.trim()) return
  if (!confirming.value) return void (confirming.value = true)
  confirming.value = false
  await act(() => inc.close(comment.value))
  comment.value = ''
}
</script>

<template>
  <div class="inc" :class="{ compact }">
    <template v-if="run">
      <h3>{{ run.title }} <small>({{ run.id }})</small></h3>
      <div class="meta">Demandé par {{ run.requester }} · {{ run.startedAt }} · urgence haute · catégorie Réseau</div>
      <div class="item req"><div class="txt">{{ run.body }}</div></div>
      <div v-for="(f, k) in run.followups" :key="k" class="item fu">
        <div class="who">{{ f.who }} <small>{{ f.at }}</small></div>
        <div class="txt">{{ f.text }}</div>
      </div>
      <div v-if="run.restoredAt" class="ok">Les postes ont retrouvé le réseau ({{ run.restoredAt }}).</div>

      <!-- Support (N1-2) : diagnostiquer puis escalader au N3, une seule fois. -->
      <div v-if="role === 'support'" class="act">
        <template v-if="run.diagnosis">
          <p class="muted">Escaladé au groupe Systèmes &amp; réseau (N3).</p>
          <p v-if="lastPts !== null" class="pts">+{{ lastPts }} pts</p>
        </template>
        <template v-else>
          <p class="muted">
            Va voir les postes concernés (G sur un poste : « Dépanner ce poste ») et teste avec l’invite de commandes, puis
            escalade au N3 avec ton diagnostic. Une seule escalade possible.
          </p>
          <label v-for="o in options" :key="o.id" class="opt">
            <input v-model="diag" type="radio" name="diag" :value="o.id" />
            <span>{{ o.text }}</span>
          </label>
          <textarea v-model="comment" rows="3" placeholder="Ce que tu as constaté (postes testés, résultats d’ipconfig et de ping…)" />
          <p v-if="confirming" class="warn">Une seule escalade possible : ton diagnostic est vérifié ?</p>
          <div class="row">
            <button v-if="confirming" class="ghost" @click="confirming = false">Pas encore</button>
            <button class="primary" :disabled="busy || !diag || !comment.trim()" @click="escalate">
              {{ confirming ? 'Oui, escalader' : 'Escalader au N3' }}
            </button>
          </div>
        </template>
      </div>

      <!-- Admin (N3) : console du switch de production SW-OPEN-01 en salle serveurs. -->
      <div v-else-if="role === 'admin'" class="act">
        <p v-if="!run.diagnosis" class="muted">Pas encore de diagnostic du support : tu peux attendre son escalade ou intervenir.</p>
        <button v-if="!takenOver" class="ghost" :disabled="busy" @click="act(() => inc.takeOver())">Prendre en charge</button>
        <p class="muted">
          Le switch de production de l’open space (SW-OPEN-01) est dans la baie de la salle serveurs : vise-le et G, onglet
          « Production ». Pense à enregistrer la configuration.
        </p>
        <textarea v-model="comment" rows="3" placeholder="Solution apportée (cause trouvée, commandes passées, vérifications)" />
        <p v-if="confirming" class="warn">Une seule clôture possible : le réseau est rétabli et vérifié ?</p>
        <div class="row">
          <button v-if="confirming" class="ghost" @click="confirming = false">Pas encore</button>
          <button class="primary" :disabled="busy || !comment.trim()" @click="close">{{ confirming ? 'Oui, clôturer' : 'Résoudre l’incident' }}</button>
        </div>
      </div>
      <p v-else class="muted">Ticket suivi par le support et l’équipe Systèmes &amp; réseau.</p>
      <p v-if="error" class="warn">{{ error }}</p>
    </template>

    <template v-else-if="last">
      <h3>{{ last.title }} <small>({{ last.id }}, clos)</small></h3>
      <div class="meta">Clôturé par {{ last.closed?.by }} · {{ last.closed?.at }}</div>
      <div v-if="role === 'admin' && last.closed && last.closed.result.total" class="result">
        <b>{{ last.closed.result.detail }}</b>
        <span class="pts">+{{ last.closed.result.pts }} pts</span>
      </div>
    </template>
    <p v-else class="muted">Aucun incident réseau en cours.</p>
  </div>
</template>

<style scoped>
.inc {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
}
h3 {
  margin: 0;
  font-size: 15px;
}
small {
  font-weight: 400;
  opacity: 0.7;
}
.meta,
.muted {
  opacity: 0.75;
  font-size: 12px;
  margin: 0;
}
.item {
  border-left: 3px solid #f08c00;
  padding: 6px 10px;
  background: rgba(127, 127, 127, 0.1);
  white-space: pre-wrap;
}
.item.fu {
  border-color: #1c7ed6;
}
.who {
  font-weight: 600;
  margin-bottom: 2px;
}
.ok {
  color: #2f9e44;
  font-weight: 600;
}
.act {
  display: flex;
  flex-direction: column;
  gap: 6px;
  border-top: 1px solid rgba(127, 127, 127, 0.3);
  padding-top: 8px;
}
.opt {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  cursor: pointer;
}
textarea {
  font: inherit;
  padding: 6px;
  resize: vertical;
}
.row {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
.primary,
.ghost {
  border: 0;
  padding: 7px 12px;
  font-weight: 600;
  cursor: pointer;
}
.primary {
  background: #1c7ed6;
  color: #fff;
}
.primary:disabled {
  opacity: 0.5;
  cursor: default;
}
.ghost {
  background: rgba(127, 127, 127, 0.2);
  color: inherit;
  align-self: flex-start;
}
.warn {
  color: #e8590c;
  margin: 0;
}
.result {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pts {
  color: #2f9e44;
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}
</style>
