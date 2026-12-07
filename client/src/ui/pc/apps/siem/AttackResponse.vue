<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { attackDef, qualificationOptions, responseOptions, type ResponseId } from '@/logic/attacks'
import type { SecurityEvent } from '@/logic/securityEvents'
import { useAttackStore } from '@/stores/attack'
import { useGameStore } from '@/stores/game'

// Réponse à un incident de sécurité : l'analyste qualifie l'attaque, désigne la source, le compte et
// l'hôte (parmi ce que montre le SIEM), choisit ses mesures, puis clôture UNE fois. Score sans correction.

const props = defineProps<{ events: readonly SecurityEvent[] }>()
const emit = defineEmits<{ filter: [q: string] }>()
const game = useGameStore()
const att = useAttackStore()
const run = computed(() => att.current)
const def = computed(() => (run.value ? attackDef(run.value.attack) : undefined))
const last = computed(() => att.history.find((r) => r.closed && r.closed.by !== 'Enseignant') ?? null)
const isCyber = computed(() => game.roleId === 'cyber')

const open = ref(false)
const kind = ref('')
const ip = ref('')
const user = ref('')
const host = ref('')
const actions = ref<ResponseId[]>([])
const comment = ref('')
const confirming = ref(false)
const busy = ref(false)
const error = ref('')

watch(() => run.value?.id, () => {
  kind.value = ip.value = user.value = host.value = comment.value = ''
  actions.value = []
  confirming.value = false
  open.value = false
})

const quals = computed(() => (run.value ? qualificationOptions(run.value.id) : []))
const responses = computed(() => (run.value ? responseOptions(run.value.id) : []))
/** Candidats : ce que le SIEM montre (gravité ≥ moyenne), dans l'ordre alphabétique, sans indice. */
const suspicious = computed(() => props.events.filter((e) => e.severity !== 'info' && e.severity !== 'low'))
const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b))
const ips = computed(() => uniq(suspicious.value.map((e) => e.source)))
const users = computed(() => uniq(suspicious.value.map((e) => e.user).filter((u) => u !== '-')))
const hosts = computed(() => uniq(suspicious.value.map((e) => e.host)))

const ready = computed(() => !!(kind.value && ip.value && user.value && host.value && actions.value.length && comment.value.trim()))

async function submit() {
  if (!ready.value || busy.value) return
  if (!confirming.value) return void (confirming.value = true)
  confirming.value = false
  busy.value = true
  error.value = ''
  try {
    await att.respond({ kind: kind.value, ip: ip.value, user: user.value, host: host.value, actions: [...actions.value] }, comment.value)
    open.value = false
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section v-if="run && run.alerted" class="incident">
    <div class="bar" @click="open = !open">
      <span class="dot" />
      <b>Incident de sécurité {{ run.id }}</b>
      <span class="what">{{ def?.alert }}</span>
      <span class="since">depuis {{ run.startedAt }}</span>
      <button v-if="isCyber" class="go">{{ open ? 'Masquer' : 'Répondre à l’incident' }}</button>
    </div>
    <div v-if="open && isCyber" class="form">
      <p class="hint">
        Enquête dans le flux (filtres, détail des événements), puis remplis la fiche. La clôture est <b>définitive</b> :
        une seule réponse par incident.
      </p>
      <div class="grid">
        <label>Type d’attaque
          <select v-model="kind"><option value="" disabled>Choisir…</option><option v-for="q in quals" :key="q.id" :value="q.id">{{ q.text }}</option></select>
        </label>
        <label>Adresse IP source
          <select v-model="ip"><option value="" disabled>Choisir…</option><option v-for="x in ips" :key="x" :value="x">{{ x }}</option></select>
        </label>
        <label>Compte en cause
          <select v-model="user">
            <option value="" disabled>Choisir…</option>
            <option value="-">Aucun compte</option>
            <option v-for="x in users" :key="x" :value="x">{{ x }}</option>
          </select>
        </label>
        <label>Hôte à traiter
          <select v-model="host"><option value="" disabled>Choisir…</option><option v-for="x in hosts" :key="x" :value="x">{{ x }}</option></select>
        </label>
      </div>
      <div class="filters">
        <button v-if="ip" class="ghost" @click="emit('filter', ip)">Voir les événements de {{ ip }}</button>
        <button v-if="user && user !== '-'" class="ghost" @click="emit('filter', user)">Voir les événements de {{ user }}</button>
      </div>
      <fieldset>
        <legend>Mesures de réponse</legend>
        <label v-for="r in responses" :key="r.id" class="check">
          <input v-model="actions" type="checkbox" :value="r.id" /> {{ r.text }}
        </label>
      </fieldset>
      <label class="comment">Rapport d’incident (chronologie, ce que tu as constaté, ce que tu as fait)
        <textarea v-model="comment" rows="3" />
      </label>
      <div class="foot">
        <span v-if="error" class="err">{{ error }}</span>
        <span v-else-if="confirming" class="warn">Confirmer la clôture ? Elle est définitive.</span>
        <button class="go" :disabled="!ready || busy" @click="submit">{{ confirming ? 'Confirmer' : 'Clôturer l’incident' }}</button>
        <button v-if="confirming" class="ghost" @click="confirming = false">Annuler</button>
      </div>
    </div>
  </section>
  <section v-else-if="last && isCyber" class="incident closed">
    <div class="bar">
      <b>Incident {{ last.id }} clos</b>
      <span class="what">{{ last.closed!.result.detail }} · +{{ last.closed!.result.pts }} pts</span>
      <span class="since">{{ last.closed!.at }}</span>
    </div>
  </section>
</template>

<style scoped>
.incident {
  background: #2a1214;
  border: 1px solid #f85149;
  border-radius: 4px;
}
.incident.closed {
  background: #161b22;
  border-color: #30363d;
}
.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  cursor: pointer;
  color: #f0f6fc;
}
.closed .bar {
  cursor: default;
}
.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #f85149;
  animation: blink 1s infinite;
}
@keyframes blink {
  50% {
    opacity: 0.2;
  }
}
.what {
  flex: 1;
  color: #ffa198;
}
.closed .what {
  color: #c9d1d9;
}
.since {
  color: #8b949e;
}
.form {
  border-top: 1px solid #5a1e22;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hint {
  color: #c9d1d9;
}
.grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #8b949e;
}
select,
textarea {
  background: #0d1117;
  border: 1px solid #30363d;
  color: #c9d1d9;
  border-radius: 4px;
  padding: 4px 6px;
  font: inherit;
}
textarea {
  resize: vertical;
}
.filters {
  display: flex;
  gap: 8px;
}
fieldset {
  border: 1px solid #30363d;
  border-radius: 4px;
  padding: 6px 10px 8px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 16px;
}
legend {
  color: #f0f6fc;
  padding: 0 4px;
}
.check {
  flex-direction: row;
  align-items: center;
  gap: 6px;
  color: #c9d1d9;
  cursor: pointer;
}
.foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}
.err {
  color: #f85149;
}
.warn {
  color: #fab005;
}
button {
  border-radius: 4px;
  padding: 4px 12px;
  font: inherit;
  cursor: pointer;
  border: 1px solid #30363d;
}
.go {
  background: #da3633;
  border-color: #f85149;
  color: #fff;
}
.go:disabled {
  opacity: 0.5;
  cursor: default;
}
.ghost {
  background: #21262d;
  color: #c9d1d9;
}
</style>
