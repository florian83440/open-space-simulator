<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ROLE_GUIDES, TOOL_BASICS } from '@/data/guides'
import { getRole, ROLES, type RoleId } from '@/data/roles'
import { CHAIN, ROLE_INTRO, SUPPORT_ROLES } from '@/data/tasks'
import { appsForRole } from '@/data/workstation'
import { useGameStore } from '@/stores/game'
import Icon from '../../../Icon.vue'

// « Guide du métier » : une petite doc façon wiki pour comprendre son rôle et ses outils.
// Ouvert sur le rôle du joueur ; on peut lire celui des autres pour comprendre leur travail.

const game = useGameStore()
const roleId = ref<RoleId>(game.roleId)
watch(
  () => game.roleId,
  (r) => (roleId.value = r),
)

type Section = 'metier' | 'projet' | 'outils' | 'equipe' | 'pieges' | 'glossaire'
const SECTIONS: { id: Section; label: string; icon: 'info' | 'list' | 'settings' | 'users' | 'alert' | 'book' }[] = [
  { id: 'metier', label: 'Le métier', icon: 'info' },
  { id: 'projet', label: 'Faire avancer le projet', icon: 'list' },
  { id: 'outils', label: 'Mes outils', icon: 'settings' },
  { id: 'equipe', label: 'Avec qui travailler', icon: 'users' },
  { id: 'pieges', label: 'Pièges à éviter', icon: 'alert' },
  { id: 'glossaire', label: 'Glossaire', icon: 'book' },
]
const section = ref<Section>('metier')

const role = computed(() => getRole(roleId.value))
const guide = computed(() => ROLE_GUIDES[roleId.value])
const intro = computed(() => ROLE_INTRO[roleId.value])
const mine = computed(() => roleId.value === game.roleId)
const support = computed(() => SUPPORT_ROLES.includes(roleId.value))

const tools = computed(() =>
  appsForRole(roleId.value)
    .filter((a) => a.id !== 'guide')
    .map((a) => {
      const extra = guide.value.outils[a.id]
      return {
        app: a,
        usage: extra?.usage ?? TOOL_BASICS[a.id].usage,
        general: extra ? TOOL_BASICS[a.id].usage : null,
        steps: [...TOOL_BASICS[a.id].steps, ...(extra?.steps ?? [])],
      }
    }),
)

const chain = computed(() =>
  CHAIN.map((id) => (id === 'client' ? { id, court: 'Client', color: '#868e96' } : { id, court: getRole(id).court, color: getRole(id).color })),
)

function nomDe(id: RoleId | 'client'): string {
  return id === 'client' ? 'Le client' : getRole(id).nom
}
</script>

<template>
  <div class="guide">
    <aside class="side">
      <label class="pick">
        <span>Métier</span>
        <select v-model="roleId">
          <option v-for="r in ROLES" :key="r.id" :value="r.id">{{ r.nom }}{{ r.id === game.roleId ? ' (moi)' : '' }}</option>
        </select>
      </label>
      <nav>
        <button v-for="s in SECTIONS" :key="s.id" :class="{ on: section === s.id }" @click="section = s.id">
          <Icon :name="s.icon" :size="15" />{{ s.label }}
        </button>
      </nav>
      <p class="hint">Touche <b>F1</b> en jeu : ce qu’il faut faire maintenant.</p>
    </aside>

    <main class="page">
      <header class="head" :style="{ borderColor: role.color }">
        <span class="badge" :style="{ background: role.color }">{{ role.court }}</span>
        <div>
          <h1>{{ role.nom }}</h1>
          <p class="sub">{{ mine ? 'Ton métier' : 'Guide d’un autre métier de l’équipe' }} · {{ role.mission }}</p>
        </div>
      </header>

      <section v-if="section === 'metier'">
        <h2>Dans la vraie vie</h2>
        <p>{{ guide.metier }}</p>
        <h2>Dans l’équipe TechShop</h2>
        <p>{{ intro.presentation }}</p>
        <table class="facts">
          <tbody>
            <tr><th>Ta place</th><td>{{ intro.place }}</td></tr>
            <tr><th>Tu reçois</th><td>{{ intro.recoit }}</td></tr>
            <tr><th>Tu produis</th><td>{{ intro.produit }}</td></tr>
          </tbody>
        </table>
        <h2>La chaîne d’un lot</h2>
        <div class="chain">
          <template v-for="(c, i) in chain" :key="c.id">
            <span class="step" :class="{ me: c.id === roleId }" :style="{ borderColor: c.color }">{{ c.court }}</span>
            <span v-if="i < chain.length - 1" class="arrow">→</span>
          </template>
        </div>
        <p v-if="support" class="note">Ton rôle est <b>en appui</b> de cette chaîne : tu n’as pas d’étape à toi, mais l’équipe a besoin de toi pour avancer.</p>
        <p v-else class="note">Chaque étape n’est faite que par un seul rôle : si tu ne fais pas la tienne, le lot ne va pas plus loin.</p>
      </section>

      <section v-else-if="section === 'projet'">
        <h2>Faire avancer le projet, étape par étape</h2>
        <ol class="steps">
          <li v-for="(p, i) in guide.projet" :key="i">{{ p }}</li>
        </ol>
        <p class="note">Le travail du moment se trouve dans <b>Mon poste › Mon travail</b>. L’état de chaque lot est dans <b>Projet de l’équipe</b>.</p>
      </section>

      <section v-else-if="section === 'outils'">
        <h2>Les outils de ton poste</h2>
        <article v-for="t in tools" :key="t.app.id" class="tool">
          <h3>
            <span class="glyph" :style="{ background: t.app.tint }"><Icon :name="t.app.icon" :size="16" /></span>
            {{ t.app.nom }}
          </h3>
          <p>{{ t.usage }}</p>
          <p v-if="t.general" class="muted">{{ t.general }}</p>
          <ul>
            <li v-for="(s, i) in t.steps" :key="i">{{ s }}</li>
          </ul>
        </article>
      </section>

      <section v-else-if="section === 'equipe'">
        <h2>Avec qui travailler</h2>
        <div v-for="c in guide.collabore" :key="c.avec" class="mate">
          <b>{{ nomDe(c.avec) }}</b>
          <span>{{ c.pourquoi }}</span>
        </div>
        <p class="note">En classe, va lui parler. Une question posée tôt évite un bug en production.</p>
      </section>

      <section v-else-if="section === 'pieges'">
        <h2>Pièges à éviter</h2>
        <ul class="warn">
          <li v-for="(p, i) in guide.pieges" :key="i">{{ p }}</li>
        </ul>
      </section>

      <section v-else>
        <h2>Glossaire</h2>
        <dl>
          <template v-for="[mot, def] in guide.glossaire" :key="mot">
            <dt>{{ mot }}</dt>
            <dd>{{ def }}</dd>
          </template>
        </dl>
      </section>
    </main>
  </div>
</template>

<style scoped>
.guide {
  display: flex;
  height: 100%;
  background: #fff;
  color: #1b2430;
  font-size: 0.86rem;
}
.side {
  width: 220px;
  flex: none;
  background: #f4f5f7;
  border-right: 1px solid #dfe3e8;
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.pick {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.72rem;
  color: #5b6573;
  padding: 0 4px;
}
.pick select {
  font: inherit;
  font-size: 0.82rem;
  padding: 5px;
  border: 1px solid #c8ced6;
  background: #fff;
  color: #1b2430;
}
nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
nav button {
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  padding: 7px 8px;
  border: 0;
  background: transparent;
  color: #2b3542;
  font: inherit;
  cursor: pointer;
}
nav button:hover {
  background: #e7eaee;
}
nav button.on {
  background: #dde7f5;
  color: #0c4a9e;
  font-weight: 600;
}
.hint {
  margin-top: auto;
  font-size: 0.74rem;
  color: #5b6573;
  padding: 0 4px;
}
.page {
  flex: 1;
  overflow: auto;
  padding: 18px 28px 28px;
  max-width: 820px;
}
.head {
  display: flex;
  align-items: center;
  gap: 12px;
  border-bottom: 3px solid;
  padding-bottom: 12px;
  margin-bottom: 6px;
}
.badge {
  color: #fff;
  font-weight: 700;
  padding: 8px 10px;
  min-width: 34px;
  text-align: center;
}
h1 {
  margin: 0;
  font-size: 1.3rem;
}
.sub {
  margin: 2px 0 0;
  color: #5b6573;
}
h2 {
  font-size: 1rem;
  margin: 18px 0 6px;
}
h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 4px;
  font-size: 0.92rem;
}
p {
  line-height: 1.5;
  margin: 4px 0;
}
.facts {
  border-collapse: collapse;
  margin-top: 8px;
}
.facts th {
  text-align: left;
  padding: 5px 14px 5px 0;
  color: #5b6573;
  font-weight: 600;
  white-space: nowrap;
  vertical-align: top;
}
.facts td {
  padding: 5px 0;
}
.chain {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.step {
  border: 2px solid;
  padding: 3px 9px;
  font-weight: 600;
}
.step.me {
  background: #fff4d6;
}
.arrow {
  color: #8a94a3;
}
.note {
  margin-top: 12px;
  padding: 8px 10px;
  background: #eef4fb;
  border-left: 3px solid #1868db;
}
.steps li,
.tool li,
.warn li {
  margin: 4px 0;
  line-height: 1.45;
}
.tool {
  border: 1px solid #e1e5ea;
  padding: 10px 12px;
  margin: 8px 0;
}
.tool ul {
  margin: 6px 0 0;
  padding-left: 20px;
}
.glyph {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  color: #fff;
}
.muted {
  color: #5b6573;
  font-size: 0.8rem;
}
.mate {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 0;
  border-bottom: 1px solid #eef0f3;
}
.warn li::marker {
  color: #e8590c;
}
dt {
  font-weight: 700;
  margin-top: 10px;
}
dd {
  margin: 2px 0 0 0;
  color: #39424e;
}
</style>
