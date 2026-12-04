<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { actionsFor, atDesk, statusLabel, typeLabel, type ActionId } from '@/logic/fieldwork'
import { useFieldworkStore } from '@/stores/fieldwork'
import { useParcStore } from '@/stores/parc'
import Icon from '@/ui/Icon.vue'

// Intervention physique du support : au poste de l'utilisateur (diagnostic, actions, matériel) ou
// au stock informatique (prendre / déposer du matériel). Rien ici ne met à jour GLPI : la fiche du
// parc et la clôture du ticket se font dans GLPI, comme en vrai.

const fw = useFieldworkStore()
const parc = useParcStore()
const iv = computed(() => fw.current)
const s = computed(() => fw.state)

type Kind = ReturnType<typeof actionsFor>[number]['kind']
const GROUPS = computed<{ kind: Kind; label: string }[]>(() => [
  { kind: 'diag', label: 'Diagnostic' },
  { kind: 'logiciel', label: iv.value?.printer ? 'Intervention sur l’imprimante' : 'Intervention sur le poste' },
  { kind: 'materiel', label: 'Matériel' },
  { kind: 'fin', label: 'Vérification' },
])
const actions = (k: Kind) => (iv.value ? actionsFor(iv.value).filter((a) => a.kind === k) : [])
const onDesk = computed(() => {
  const st = s.value
  return st ? parc.records.filter((r) => atDesk(st.place[r.id], st.user)) : []
})
/** Fiche GLPI de l'imprimante concernée (ce que dit la doc, pas forcément la réalité). */
const printerRec = computed(() => (iv.value?.printer ? parc.find(iv.value.printer) : undefined))
const stockByType = computed(() => {
  const m = new Map<string, typeof parc.records>()
  for (const r of fw.inStock) m.set(typeLabel(r.type), [...(m.get(typeLabel(r.type)) ?? []), r])
  return [...m.entries()]
})
const disabled = (a: ActionId) => (a === 'remplacer' || a === 'ajouter') && !fw.hands

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && fw.panel) {
    e.stopPropagation()
    fw.close()
  }
}
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div v-if="fw.panel" class="field" role="dialog">
    <div class="box">
      <header class="bar">
        <Icon :name="fw.panel === 'desk' ? 'monitor' : 'blocks'" />
        <strong v-if="fw.panel === 'desk' && iv?.printer">Imprimante {{ iv.printer }} — coin impression</strong>
        <strong v-else-if="fw.panel === 'desk' && s">Poste de {{ s.user }}</strong>
        <strong v-else>Stock informatique</strong>
        <span class="grow" />
        <span class="hands" :class="{ empty: !fw.hands }">
          En main : <b>{{ fw.hands ? `${typeLabel(fw.hands.type)} ${fw.hands.id}` : 'rien' }}</b>
        </span>
        <button class="close" title="Fermer (Échap)" @click="fw.close()">✕</button>
      </header>

      <!-- Au poste de l'utilisateur -->
      <div v-if="fw.panel === 'desk' && iv && s" class="body">
        <aside class="left">
          <h3><Icon name="ticket" :size="14" /> Ticket GLPI n° {{ fw.ticketId }}</h3>
          <p class="title">{{ iv.titre }}</p>
          <p class="ticket">{{ iv.ticket }}</p>
          <template v-if="iv.printer">
            <h3><Icon name="monitor" :size="14" /> Fiche du parc</h3>
            <ul class="assets">
              <li v-if="printerRec"><b>{{ printerRec.id }}</b> {{ printerRec.model }} — {{ statusLabel(printerRec.status) }}</li>
            </ul>
            <p class="hint">Demande de {{ s.user }}, qui travaille à son poste.</p>
          </template>
          <h3 v-else><Icon name="monitor" :size="14" /> Sur le bureau</h3>
          <ul v-if="!iv.printer" class="assets">
            <li v-for="r in onDesk" :key="r.id"><b>{{ r.id }}</b> {{ typeLabel(r.type) }}</li>
          </ul>
          <p class="hint">
            Une fois sur place : diagnostique, agis, fais vérifier. Puis, dans GLPI, mets à jour les fiches du parc,
            écris ton suivi et clôture (ou escalade) le ticket.
          </p>
        </aside>
        <main class="center">
          <section v-for="g in GROUPS.filter((x) => actions(x.kind).length)" :key="g.kind">
            <h4>{{ g.label }}</h4>
            <div class="acts">
              <button v-for="a in actions(g.kind)" :key="a.id" :disabled="disabled(a.id)" @click="fw.doAction(a.id)">{{ a.label }}</button>
            </div>
          </section>
        </main>
        <aside class="journal">
          <h3>Ce que tu constates</h3>
          <p v-for="(l, i) in fw.journal" :key="fw.journal.length - i" :class="{ last: i === 0 }">{{ l }}</p>
          <p v-if="!fw.journal.length" class="muted">Rien pour l’instant.</p>
        </aside>
      </div>

      <!-- Au stock -->
      <div v-else-if="fw.panel === 'stock'" class="body stock">
        <main class="center">
          <p class="hint">
            Le matériel réellement présent sur les étagères. Prendre ou déposer un équipement ne change pas sa
            fiche GLPI : c’est à toi de la tenir à jour (Parc).
          </p>
          <section v-for="[label, items] in stockByType" :key="label">
            <h4>{{ label }}</h4>
            <div class="shelf">
              <div v-for="r in items" :key="r.id" class="item">
                <b>{{ r.id }}</b>
                <small>{{ r.model }}</small>
                <button :disabled="!!fw.hands || !fw.state" @click="fw.take(r.id)">Prendre</button>
              </div>
            </div>
          </section>
          <p v-if="!fw.state" class="muted">Aucune intervention en cours : rien à sortir du stock.</p>
        </main>
        <aside class="journal">
          <h3>En main</h3>
          <template v-if="fw.hands">
            <p><b>{{ fw.hands.id }}</b> — {{ typeLabel(fw.hands.type) }}<br /><small>{{ fw.hands.model }}</small></p>
            <button class="primary" @click="fw.deposit()">Déposer sur l’étagère</button>
          </template>
          <p v-else class="muted">Les mains vides. On ne porte qu’un équipement à la fois.</p>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.field {
  position: fixed;
  inset: 0;
  z-index: 38;
  background: rgba(10, 13, 18, 0.7);
  display: grid;
  place-items: center;
  color: var(--text);
  font-family: var(--font);
}
.box {
  width: min(1100px, 94vw);
  height: min(640px, 88vh);
  display: flex;
  flex-direction: column;
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: 0 20px 60px #0008;
}
.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  border-bottom: 1px solid var(--border);
}
.grow {
  flex: 1;
}
.hands {
  font-size: 12px;
  padding: 4px 8px;
  border: 1px solid var(--accent);
  color: var(--accent);
}
.hands.empty {
  border-color: var(--border);
  color: var(--muted);
}
.close {
  background: none;
  border: 1px solid var(--border);
  color: var(--text);
  width: 30px;
  height: 26px;
  cursor: pointer;
}
.close:hover {
  background: #c42b1c;
}
.body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 260px 1fr 300px;
}
.body.stock {
  grid-template-columns: 1fr 300px;
}
.left,
.journal,
.center {
  padding: 12px 14px;
  overflow: auto;
  font-size: 13px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.left {
  border-right: 1px solid var(--border);
}
.journal {
  border-left: 1px solid var(--border);
  background: var(--panel-2);
}
h3 {
  font: 600 13px var(--font-title);
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 4px;
}
h4 {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--muted);
  margin-bottom: 6px;
}
.title {
  font-weight: 700;
}
.ticket {
  background: var(--panel-2);
  border-left: 3px solid var(--accent);
  padding: 8px;
  line-height: 1.45;
}
.assets {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.hint,
.muted {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.45;
}
.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.acts button,
.item button {
  background: var(--panel-2);
  border: 1px solid var(--border);
  color: var(--text);
  padding: 6px 9px;
  cursor: pointer;
  text-align: left;
  font-size: 12.5px;
}
.acts button:hover:not(:disabled),
.item button:hover:not(:disabled) {
  border-color: var(--accent);
}
button:disabled {
  opacity: 0.45;
  cursor: default;
}
.journal p {
  line-height: 1.45;
  padding-bottom: 6px;
  border-bottom: 1px dashed var(--border);
  color: var(--muted);
}
.journal p.last {
  color: var(--text);
}
.shelf {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 8px;
}
.item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--border);
  background: var(--panel-2);
}
.item small {
  color: var(--muted);
}
.primary {
  background: var(--accent);
  color: var(--accent-ink);
  border: 0;
  padding: 8px 12px;
  font-weight: 600;
  cursor: pointer;
}
</style>
