<script setup lang="ts">
import { computed } from 'vue'
import { personForRole } from '@/data/people'
import { getRole } from '@/data/roles'
import { isTeamRole } from '@/data/teams'
import { getPcApp, type PcAppId } from '@/data/workstation'
import { appTips } from '@/logic/appTips'
import { net } from '@/net/client'
import { useGameStore } from '@/stores/game'
import { useProjectStore } from '@/stores/project'
import { useSettingsStore } from '@/stores/settings'

/** Panneau « Astuces » d'une fenêtre : quoi faire ici et à qui demander, jamais la réponse. */
const props = defineProps<{ app: PcAppId }>()
defineEmits<{ close: [] }>()

const game = useGameStore()
const project = useProjectStore()
const settings = useSettingsStore()

const tips = computed(() =>
  appTips({
    role: game.roleId,
    app: props.app,
    todo: project.todoFor(game.roleId).map((t) => ({ text: t.text, app: t.app, appName: getPcApp(t.app)?.nom ?? t.app })),
  }),
)

/** Qui tient ce rôle : le joueur connecté s'il y en a un (même équipe pour un rôle d'équipe), sinon le collègue PNJ. */
function who(avec: string) {
  if (avec === 'client') return { name: 'Le client', role: 'par mail', online: false }
  const role = avec as Parameters<typeof getRole>[0]
  const player = net.online
    ? net.roster.find((p) => p.connected && p.role === role && (!isTeamRole(role) || p.team === game.teamId))
    : undefined
  return { name: player?.name ?? personForRole(role, game.teamId).name, role: getRole(role).court, online: !!player }
}
</script>

<template>
  <aside class="tips" @keydown.stop>
    <header>
      <span class="bulb">💡</span>
      <b>Astuces — {{ getPcApp(app)?.nom }}</b>
      <span class="x" title="Fermer les astuces" @click="$emit('close')">✕</span>
    </header>
    <div class="scroll">
      <section>
        <h4>À quoi ça te sert</h4>
        <p>{{ settings.text(tips.usage) }}</p>
      </section>
      <section v-if="tips.maintenant" class="now" :class="{ ici: tips.maintenant.ici }">
        <h4>{{ tips.maintenant.ici ? 'Ce qui t’attend ici' : 'Ton travail du moment' }}</h4>
        <p class="task">{{ tips.maintenant.text }}</p>
        <p v-if="tips.maintenant.aide">{{ settings.text(tips.maintenant.aide) }}</p>
      </section>
      <section>
        <h4>Comment t’y prendre</h4>
        <ul>
          <li v-for="(s, i) in tips.etapes" :key="i">{{ settings.text(s) }}</li>
        </ul>
      </section>
      <section v-if="tips.demander.length">
        <h4>À qui demander</h4>
        <ul class="ask">
          <li v-for="(a, i) in tips.demander" :key="i">
            <span class="who">
              {{ who(a.avec).name }} <small>({{ who(a.avec).role }})</small>
              <span v-if="who(a.avec).online" class="on" title="Joueur connecté">● en ligne</span>
            </span>
            <span class="when">{{ a.quand }}</span>
          </li>
        </ul>
        <p class="how">{{ settings.text('Va le voir, écris-lui (chat [[chat]]) ou appelle-le (téléphone [[phone]]).') }}</p>
      </section>
      <p class="foot">Les astuces te disent où chercher et à qui parler, jamais la réponse.</p>
    </div>
  </aside>
</template>

<style scoped>
.tips {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(360px, 90%);
  background: #fffdf5;
  border-left: 1px solid #e0d6b0;
  box-shadow: -6px 0 18px rgba(0, 0, 0, 0.18);
  display: flex;
  flex-direction: column;
  z-index: 5;
  font-size: 0.8rem;
  color: #2b2b2b;
}
header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: #fff3c4;
  border-bottom: 1px solid #e0d6b0;
}
header b {
  flex: 1;
}
.x {
  cursor: pointer;
  padding: 2px 6px;
}
.x:hover {
  background: #f0e3a8;
}
.scroll {
  overflow: auto;
  padding: 4px 14px 14px;
}
h4 {
  margin: 12px 0 4px;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #8a6d00;
}
p {
  margin: 4px 0;
  line-height: 1.4;
}
ul {
  margin: 4px 0;
  padding-left: 18px;
  line-height: 1.4;
}
li {
  margin: 3px 0;
}
.now {
  background: #f1f3f5;
  border-left: 3px solid #adb5bd;
  padding: 2px 10px 6px;
  margin-top: 10px;
}
.now.ici {
  background: #e6fcf5;
  border-left-color: #12b5a6;
}
.now h4 {
  margin-top: 6px;
}
.task {
  font-weight: 700;
}
.ask {
  list-style: none;
  padding: 0;
}
.ask li {
  display: flex;
  flex-direction: column;
  padding: 6px 8px;
  border: 1px solid #ece4c4;
  background: #fff;
  margin: 5px 0;
}
.who {
  font-weight: 700;
}
.who small {
  font-weight: 400;
  color: #666;
}
.on {
  margin-left: 6px;
  font-weight: 400;
  font-size: 0.7rem;
  color: #2b8a3e;
}
.when {
  color: #444;
}
.how {
  color: #555;
  font-style: italic;
}
.foot {
  margin-top: 14px;
  font-size: 0.72rem;
  color: #777;
}
</style>
