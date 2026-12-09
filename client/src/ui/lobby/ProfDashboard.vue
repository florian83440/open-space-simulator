<script setup lang="ts">
import { computed, ref } from 'vue'
import { LOTS } from '@/data/project/lots'
import { ROLES, getRole, type RoleId } from '@/data/roles'
import { isTeamRole, TEAM_IDS, TEAM_ROLES, ZONES, zoneOf, type TeamId, type ZoneId } from '@/data/teams'
import { stageInfo, type Stage } from '@/logic/project'
import { net, prof } from '@/net/client'
import type { PlayerView } from '@/net/protocol'
import { PANNES } from '@/logic/network/pannes'
import { ATTACKS } from '@/logic/attacks'

// Espace enseignant : créer la partie (code), répartir les étudiants, lancer, suivre l'avancement.

const lobby = computed(() => (net.lobby?.code ? net.lobby : null))
const players = computed(() => [...(lobby.value?.players ?? [])].sort((a, b) => a.name.localeCompare(b.name)))
const running = computed(() => lobby.value?.status === 'en-cours')
const joinUrl = location.origin

const COLS: ZoneId[] = ['a', 'b', 'transverse']
const zoneOfPlayer = (p: PlayerView): ZoneId | null => (p.role ? zoneOf(p.role, p.team ?? 'a') : null)
/** Composition : rôle → zone → prénoms. */
const grid = computed(() => {
  const g: Record<string, Record<string, string[]>> = {}
  for (const p of players.value) {
    const z = zoneOfPlayer(p)
    if (!p.role || !z) continue
    ;((g[p.role] ??= {})[z] ??= []).push(p.name)
  }
  return g
})
const unassigned = computed(() => players.value.filter((p) => !p.role))

/** Ce qui manque pour que la chaîne d'une équipe tourne (la forme, sans imposer). */
const warnings = computed(() => {
  const out: string[] = []
  const has = (role: RoleId, z: ZoneId) => !!grid.value[role]?.[z]?.length
  for (const t of TEAM_IDS) {
    const any = TEAM_ROLES.some((r) => has(r, t))
    if (!any) continue
    const missing = TEAM_ROLES.filter((r) => !has(r, t)).map((r) => getRole(r).court)
    if (missing.length) out.push(`${ZONES[t].court} : pas de ${missing.join(', ')}`)
  }
  if (players.value.some((p) => p.role) && !has('devops', 'transverse')) out.push('Personne au DevOps : aucune mise en production possible')
  return out
})

function setRole(p: PlayerView, v: string) {
  prof.assign(p.id, p.team ?? 'a', (v || null) as RoleId | null)
}
function setTeam(p: PlayerView, v: string) {
  prof.assign(p.id, v as TeamId, p.role)
}
function create() {
  if (lobby.value && !confirm('Créer une nouvelle partie ? La partie en cours sera terminée pour tous les étudiants.')) return
  prof.create()
}
function end() {
  if (confirm('Terminer la partie pour tous les étudiants ?')) prof.end()
}
function kick(p: PlayerView) {
  if (confirm(`Retirer ${p.name} de la partie ?`)) prof.kick(p.id)
}
/** Incidents réseau : scénario choisi (vide = au hasard). */
const panne = ref('')
function triggerIncident() {
  if (confirm('Faire tomber une panne réseau maintenant ? Les postes concernés perdront l’accès aux applis réseau.'))
    prof.incident('trigger', { panne: panne.value || null })
}
function resolveIncident() {
  if (confirm('Rétablir le réseau sans dépannage (aucun point attribué) ?')) prof.incident('resolve')
}

/** Cyberattaques : scénario choisi (vide = au hasard). */
const attaque = ref('')
function triggerAttack() {
  if (confirm('Lancer une cyberattaque maintenant ? Ses traces arriveront dans le SIEM de l’analyste cybersécurité.'))
    prof.attack('trigger', { attack: attaque.value || null })
}
function resolveAttack() {
  if (confirm('Arrêter l’attaque sans réponse de l’analyste (aucun point attribué) ?')) prof.attack('resolve')
}

const stageLabel = (s: string) => stageInfo(s as Stage).label
</script>

<template>
  <div class="lobby-bg">
    <div class="dash">
      <header>
        <div>
          <h1>ESPACE <span>ENSEIGNANT</span></h1>
          <p class="sub">Open Space Simulator · TechCorp</p>
        </div>
        <div class="actions">
          <button class="ghost" @click="create">{{ lobby ? 'Nouvelle partie' : 'Créer une partie' }}</button>
          <button v-if="lobby" class="danger" @click="end">Terminer la partie</button>
          <button class="ghost" @click="prof.logout()">Déconnexion</button>
        </div>
      </header>
      <p v-if="net.error" class="err">{{ net.error }}</p>

      <section v-if="!lobby" class="card empty">
        <p>Aucune partie en cours. Crée une partie : un code s’affiche, les étudiants le saisissent sur l’écran d’accueil.</p>
      </section>

      <template v-else>
        <section class="card join">
          <div>
            <span class="label">Code de la partie</span>
            <b class="code">{{ lobby.code }}</b>
          </div>
          <div class="how">
            Les étudiants ouvrent <b>{{ joinUrl }}</b>, choisissent « Étudiant » et saisissent ce code et leur prénom.
            <br />
            <span class="state" :class="{ on: running }">{{ running ? 'Partie en cours' : 'En attente de lancement' }}</span>
            · {{ players.length }} étudiant{{ players.length > 1 ? 's' : '' }}
            · {{ players.filter((p) => p.connected).length }} connecté{{ players.filter((p) => p.connected).length > 1 ? 's' : '' }}
          </div>
          <div class="actions">
            <button class="ghost" :disabled="!players.length" @click="prof.shuffle()">Répartir au hasard</button>
            <button v-if="!running" class="go" :disabled="!players.some((p) => p.role)" @click="prof.start()">Lancer la partie</button>
          </div>
        </section>

        <div class="cols">
          <section class="card">
            <h2>Étudiants</h2>
            <p v-if="!players.length" class="muted">En attente des connexions…</p>
            <table v-else>
              <tbody>
                <tr v-for="p in players" :key="p.id">
                  <td><span class="dot" :class="{ on: p.connected }" :title="p.connected ? 'Connecté' : 'Déconnecté'" /> {{ p.name }}</td>
                  <td>
                    <select :value="p.role ?? ''" @change="setRole(p, ($event.target as HTMLSelectElement).value)">
                      <option value="">— rôle —</option>
                      <option v-for="r in ROLES" :key="r.id" :value="r.id">{{ r.nom }}</option>
                    </select>
                  </td>
                  <td>
                    <select
                      :value="p.role && !isTeamRole(p.role) ? '' : (p.team ?? 'a')"
                      :disabled="!!p.role && !isTeamRole(p.role)"
                      @change="setTeam(p, ($event.target as HTMLSelectElement).value)"
                    >
                      <option v-if="p.role && !isTeamRole(p.role)" value="">{{ ZONES.transverse.court }}</option>
                      <option v-for="t in TEAM_IDS" :key="t" :value="t">{{ ZONES[t].court }}</option>
                    </select>
                  </td>
                  <td><button class="x" title="Retirer de la partie" @click="kick(p)">×</button></td>
                </tr>
              </tbody>
            </table>
          </section>

          <section class="card">
            <h2>Composition</h2>
            <table class="grid">
              <thead>
                <tr>
                  <th></th>
                  <th v-for="z in COLS" :key="z" :style="{ color: ZONES[z].color }">{{ ZONES[z].court }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in ROLES" :key="r.id">
                  <th :style="{ color: r.color }">{{ r.court }}</th>
                  <td v-for="z in COLS" :key="z" :class="{ na: isTeamRole(r.id) === (z === 'transverse') }">
                    <template v-if="isTeamRole(r.id) !== (z === 'transverse')">{{ grid[r.id]?.[z]?.join(', ') ?? '—' }}</template>
                  </td>
                </tr>
              </tbody>
            </table>
            <p v-if="unassigned.length" class="muted">Sans rôle : {{ unassigned.map((p) => p.name).join(', ') }}</p>
            <ul v-if="warnings.length" class="warn">
              <li v-for="w in warnings" :key="w">{{ w }}</li>
            </ul>
          </section>
        </div>

        <section v-if="lobby.stats" class="card">
          <h2>Suivi de la partie · {{ lobby.stats.clock }}</h2>
          <div class="teams">
            <div v-for="t in TEAM_IDS" :key="t" class="team" :style="{ '--c': ZONES[t].color }">
              <b>{{ ZONES[t].nom }}</b>
              <span class="score">{{ lobby.stats.teamScore[t] }} pts</span>
              <span class="muted">dont {{ lobby.stats.teamRevenue[t] }} de revenus</span>
              <ul>
                <li v-for="l in LOTS.filter((x) => x.team === t && !x.campaign)" :key="l.id">
                  {{ l.key }} {{ l.titre }} — <i>{{ stageLabel(lobby.stats.stages[l.id] ?? 'attente') }}</i>
                </li>
              </ul>
            </div>
          </div>
          <h3>Incidents réseau</h3>
          <div class="incidents">
            <label class="auto">
              <input type="checkbox" :checked="lobby.stats.autoIncidents" @change="prof.incident('auto', { auto: ($event.target as HTMLInputElement).checked })" />
              Pannes automatiques (une par jour au plus, heure tirée entre 10 h 30 et 15 h)
            </label>
            <div v-if="lobby.stats.incident" class="inc-now">
              <b>{{ lobby.stats.incident.id }} en cours depuis {{ lobby.stats.incident.since }}</b>
              <span>Cause : {{ lobby.stats.incident.cause }} · cible : {{ lobby.stats.incident.cible }}</span>
              <span class="muted">
                {{ lobby.stats.incident.escalated ? 'Escaladé par le support' : 'Pas encore escaladé' }} ·
                {{ lobby.stats.incident.restored ? 'réseau rétabli, en attente de clôture' : 'réseau toujours coupé' }}
              </span>
              <button class="danger" @click="resolveIncident">Rétablir sans dépannage</button>
            </div>
            <div v-else class="inc-new">
              <select v-model="panne">
                <option value="">Scénario au hasard</option>
                <option v-for="p in PANNES" :key="p.id" :value="p.id">{{ p.titre }}</option>
              </select>
              <button class="go" @click="triggerIncident">Déclencher une panne</button>
            </div>
            <ul v-if="lobby.stats.incidents.length" class="feed">
              <li v-for="h in lobby.stats.incidents" :key="h.id">
                <span class="muted">{{ h.id }}</span> {{ h.cause }} ({{ h.cible }}) — clos par {{ h.closedBy }} : {{ h.detail }}
              </li>
            </ul>
          </div>
          <h3>Cyberattaques</h3>
          <div class="incidents">
            <label class="auto">
              <input type="checkbox" :checked="lobby.stats.autoAttacks" @change="prof.attack('auto', { auto: ($event.target as HTMLInputElement).checked })" />
              Attaques automatiques (une par jour au plus, heure tirée entre 11 h et 16 h)
            </label>
            <div v-if="lobby.stats.attack" class="inc-now">
              <b>{{ lobby.stats.attack.id }} en cours depuis {{ lobby.stats.attack.since }}</b>
              <span>Scénario : {{ lobby.stats.attack.cause }}</span>
              <span class="muted">{{ lobby.stats.attack.alerted ? 'Alerte levée dans le SIEM, en attente de la réponse de l’analyste' : 'Premiers signes dans le SIEM, alerte pas encore levée' }}</span>
              <button class="danger" @click="resolveAttack">Arrêter l’attaque</button>
            </div>
            <div v-else class="inc-new">
              <select v-model="attaque">
                <option value="">Scénario au hasard</option>
                <option v-for="a in ATTACKS" :key="a.id" :value="a.id">{{ a.titre }}</option>
              </select>
              <button class="go" @click="triggerAttack">Lancer une attaque</button>
            </div>
            <ul v-if="lobby.stats.attacks.length" class="feed">
              <li v-for="h in lobby.stats.attacks" :key="h.id">
                <span class="muted">{{ h.id }}</span> {{ h.cause }} — clos par {{ h.closedBy }} : {{ h.detail }}
              </li>
            </ul>
          </div>
          <h3>Derniers événements</h3>
          <ul class="feed">
            <li v-for="(f, i) in lobby.stats.feed" :key="i">
              <span class="muted">{{ f.at }}</span>
              <span :style="{ color: ZONES[f.team].color }">{{ ZONES[f.team].court }}</span>
              {{ f.text }} <b v-if="f.pts" :class="{ neg: f.pts < 0 }">{{ f.pts > 0 ? '+' : '' }}{{ f.pts }}</b>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.lobby-bg {
  place-items: start center;
}
.dash {
  width: min(1180px, 96vw);
  padding: 24px 0 40px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.sub {
  margin: 2px 0 0;
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.card {
  padding: 16px 18px;
}
.empty p {
  margin: 0;
}
.join {
  display: flex;
  gap: 24px;
  align-items: center;
}
.label {
  display: block;
  font-size: 0.7rem;
  color: var(--ath-muted);
  text-transform: uppercase;
}
.code {
  font-family: var(--ath-font-title);
  font-size: 2.6rem;
  color: var(--ath-accent);
  letter-spacing: 0.18em;
}
.how {
  flex: 1;
  font-size: 0.85rem;
  line-height: 1.6;
}
.state {
  color: var(--ath-warn);
  font-weight: 700;
}
.state.on {
  color: var(--ath-ok);
}
.cols {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 14px;
}
h2 {
  font-family: var(--ath-font-title);
  font-size: 1rem;
  margin: 0 0 10px;
}
h3 {
  font-size: 0.85rem;
  margin: 14px 0 6px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
}
td,
th {
  padding: 4px 6px;
  border-bottom: 1px solid var(--ath-border);
  text-align: left;
}
td select {
  width: 100%;
  padding: 4px 6px;
}
.grid td.na {
  background: rgba(255, 255, 255, 0.03);
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  background: var(--ath-danger);
  margin-right: 4px;
}
.dot.on {
  background: var(--ath-ok);
}
.x {
  background: none;
  border: none;
  color: var(--ath-muted);
  font-size: 1.1rem;
}
.warn {
  margin: 10px 0 0;
  padding-left: 18px;
  color: var(--ath-warn);
  font-size: 0.8rem;
}
.teams {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.team {
  border: 2px solid var(--c);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.team b {
  color: var(--c);
}
.score {
  font-family: var(--ath-font-title);
  font-size: 1.4rem;
}
.team ul,
.feed {
  margin: 6px 0 0;
  padding-left: 16px;
  font-size: 0.78rem;
}
.feed {
  list-style: none;
  padding: 0;
}
.feed li {
  display: flex;
  gap: 8px;
}
.feed b {
  color: var(--ath-ok);
}
.feed b.neg {
  color: var(--ath-danger);
}
.incidents {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
}
.inc-now {
  display: flex;
  flex-direction: column;
  gap: 4px;
  border-left: 3px solid #e03131;
  padding: 6px 10px;
  align-items: flex-start;
}
.inc-new {
  display: flex;
  gap: 8px;
}
.inc-new select {
  flex: 1;
  max-width: 480px;
}
.muted {
  color: var(--ath-muted);
  font-size: 0.78rem;
}
</style>
