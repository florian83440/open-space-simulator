<script setup lang="ts">
import { computed } from 'vue'
import { initials } from '@/data/people'
import { ROLES } from '@/data/roles'
import { zoneOf, ZONES } from '@/data/teams'
import { lighten } from '@/logic/hud'
import { net } from '@/net/client'
import { SPRINT, useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useProjectStore } from '@/stores/project'
import { useVitalsStore } from '@/stores/vitals'

const game = useGameStore()
const clock = useClockStore()
const vitals = useVitalsStore()
const project = useProjectStore()

/** Les autres joueurs connectés de sa zone (son équipe, ou le pôle transverse). Pas de PNJ. */
const team = computed(() =>
  net.roster
    .filter((p) => p.connected && p.role && p.name !== net.me?.name && zoneOf(p.role, p.team ?? 'a') === game.zoneId)
    .map((p) => {
      const role = ROLES.find((r) => r.id === p.role)
      return { id: p.id, ini: initials(p.name), name: p.name, job: role?.nom ?? '', bg: lighten(role?.color ?? '#888888', 0.45) }
    })
    .sort((x, y) => x.name.localeCompare(y.name)),
)
</script>

<template>
  <div class="apanel row between clock">
    <div class="col" style="gap: 2px">
      <span class="alabel">{{ clock.dayLabel }} · Sprint {{ SPRINT }}</span>
      <span class="atitle time">{{ clock.label }}</span>
      <span class="zone" :title="`${game.fps} fps`">{{ game.zone }}</span>
      <span class="team" title="Score de l’équipe · revenus des lots en production">Équipe {{ project.score }} pts · +{{ project.income }}/min</span>
    </div>
    <div class="col gauges">
      <span>Énergie</span>
      <div class="abar" style="width: 90px"><div :style="{ width: `${vitals.v.energy}%`, background: 'var(--ath-info)' }" /></div>
      <span>Stress</span>
      <div class="abar" style="width: 90px"><div :style="{ width: `${vitals.v.stress}%`, background: 'var(--ath-warn)' }" /></div>
    </div>
  </div>
  <div class="apanel col members">
    <span class="alabel">{{ ZONES[game.zoneId].court }} · {{ team.length }} connecté{{ team.length > 1 ? 's' : '' }}</span>
    <div v-if="team.length" class="col" style="gap: 10px">
      <div v-for="m in team" :key="m.id" class="row member">
        <div class="avatar" :style="{ background: m.bg }">
          {{ m.ini }}<span class="dot" style="background: var(--ath-ok)" />
        </div>
        <div class="col who">
          <span class="nm">{{ m.name }}</span>
          <span class="job">{{ m.job }}</span>
        </div>
        <span class="st" style="color: var(--ath-ok)">En ligne</span>
      </div>
    </div>
    <span v-else class="empty">{{ net.online ? 'Aucun autre joueur connecté dans ton équipe.' : 'Partie solo : pas d’autre joueur.' }}</span>
  </div>
</template>

<style scoped>
.empty {
  font-size: 12px;
  color: var(--ath-dim);
}
.team {
  font-size: 12px;
  color: var(--ath-accent);
}
.clock {
  padding: 12px 16px;
}
.time {
  font-size: 26px;
}
.zone {
  font-size: 11px;
  color: var(--ath-dim);
}
.gauges {
  align-items: flex-end;
  gap: 4px;
}
.gauges span {
  font-size: 11px;
  color: var(--ath-muted);
}
.members {
  padding: 12px 14px;
  gap: 10px;
}
.member {
  gap: 10px;
}
.avatar {
  position: relative;
  width: 34px;
  height: 34px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: var(--ath-ink);
}
.dot {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 11px;
  height: 11px;
  border: 2px solid var(--ath-ink);
}
.who {
  flex: 1;
  min-width: 0;
}
.nm {
  font-weight: 600;
}
.job {
  font-size: 12px;
  color: var(--ath-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.st {
  font-size: 12px;
  white-space: nowrap;
}
</style>
