<script setup lang="ts">
import { occursOn } from '@/logic/recurrence'
import { computed, ref } from 'vue'
import { personForRole } from '@/data/people'
import { isInvited, useCalendarStore, meetingType, type CalendarEvent } from '@/stores/calendar'
import { formatTime, useClockStore, WEEK_DAYS } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import Icon from '../../../Icon.vue'
import MeetingDialog from './MeetingDialog.vue'

const cal = useCalendarStore()
const clock = useClockStore()
const game = useGameStore()

const FIRST_HOUR = 8
const LAST_HOUR = 19
const HOUR_PX = 52
const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i)
/** Dates fictives de la semaine affichée. */
const DATES = [7, 8, 9, 10, 11]

const scope = ref<'me' | 'team'>('me')
const dialog = ref<{ event?: CalendarEvent; day?: number; start?: number } | null>(null)

const visible = computed(() =>
  cal.events.filter(
    (e) => game.concernsMe(e.team) && (scope.value === 'team' || isInvited(e, game.roleId, game.teamId) || e.organizer === game.roleId),
  ),
)

const top = (min: number) => ((min - FIRST_HOUR * 60) / 60) * HOUR_PX
const nowTop = computed(() => top(clock.minutes))
const showNow = computed(() => clock.minutes >= FIRST_HOUR * 60 && clock.minutes <= LAST_HOUR * 60)

/** Disposition côte à côte des réunions qui se chevauchent le même jour. */
function layout(day: number) {
  const evs = visible.value.filter((e) => occursOn(e, day)).sort((a, b) => a.start - b.start || b.duration - a.duration)
  const cols: CalendarEvent[][] = []
  const placed: { e: CalendarEvent; col: number }[] = []
  for (const e of evs) {
    let c = cols.findIndex((col) => col[col.length - 1]!.start + col[col.length - 1]!.duration <= e.start)
    if (c < 0) {
      c = cols.length
      cols.push([])
    }
    cols[c]!.push(e)
    placed.push({ e, col: c })
  }
  const n = Math.max(1, cols.length)
  return placed.map(({ e, col }) => ({ e, left: (col / n) * 100, width: 100 / n }))
}

function clickSlot(day: number, ev: MouseEvent) {
  const y = ev.offsetY
  const start = FIRST_HOUR * 60 + Math.floor(y / (HOUR_PX / 2)) * 30
  dialog.value = { day, start }
}

const color = (e: CalendarEvent) => meetingType(e.type).color
</script>

<template>
  <div class="calendar">
    <div class="toolbar">
      <button class="new" @click="dialog = { day: clock.day, start: Math.ceil(clock.minutes / 30) * 30 }">
        <Icon name="plus" :size="15" />Nouvel événement
      </button>
      <span class="sep" />
      <span class="range">7 – 11 décembre 2026</span>
      <span class="spacer" />
      <div class="seg">
        <button :class="{ on: scope === 'me' }" @click="scope = 'me'">Mon calendrier</button>
        <button :class="{ on: scope === 'team' }" @click="scope = 'team'">Équipe</button>
      </div>
      <span class="view">Semaine de travail</span>
    </div>

    <div class="grid-wrap">
      <div class="head">
        <span class="gutter" />
        <div v-for="(d, i) in WEEK_DAYS" :key="d" class="dayhead" :class="{ today: i === clock.day }">
          <b>{{ DATES[i] }}</b> {{ d.toLowerCase() }}
        </div>
      </div>
      <div class="body">
        <div class="gutter">
          <div v-for="h in hours" :key="h" class="hour" :style="{ height: HOUR_PX + 'px' }">{{ h }}:00</div>
        </div>
        <div v-for="(d, i) in WEEK_DAYS" :key="d" class="day" :class="{ today: i === clock.day }" @click.self="clickSlot(i, $event)">
          <div v-for="h in hours" :key="h" class="line" :style="{ top: top(h * 60) + 'px' }" />
          <div
            v-for="{ e, left, width } in layout(i)"
            :key="e.id"
            class="event"
            :style="{
              top: top(e.start) + 'px',
              height: Math.max(18, (e.duration / 60) * HOUR_PX - 2) + 'px',
              left: `calc(${left}% + 2px)`,
              width: `calc(${width}% - 4px)`,
              '--c': color(e),
            }"
            @click="dialog = { event: e }"
          >
            <b><span v-if="e.repeat === 'daily'" class="rep" title="Se répète tous les jours">↻</span>{{ e.title }}</b>
            <span>{{ formatTime(e.start) }} – {{ formatTime(e.start + e.duration) }} · {{ e.room }}</span>
            <span class="who">{{ personForRole(e.organizer, e.team ?? game.teamId).name }}</span>
          </div>
          <div v-if="i === clock.day && showNow" class="now" :style="{ top: nowTop + 'px' }" />
        </div>
      </div>
    </div>

    <MeetingDialog v-if="dialog" v-bind="dialog" @close="dialog = null" />
  </div>
</template>

<style scoped>
.rep {
  margin-right: 4px;
  font-weight: 400;
}
.calendar {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #fff;
  position: relative;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-bottom: 1px solid #e0e0e0;
  background: #fafafa;
}
.new {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #0f6cbd;
  color: #fff;
  border: none;
  border-radius: 4px;
  padding: 7px 12px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.sep {
  width: 1px;
  height: 22px;
  background: #e0e0e0;
}
.range {
  font-weight: 600;
  font-size: 0.95rem;
}
.spacer {
  flex: 1;
}
.seg {
  display: flex;
  border: 1px solid #d1d1d1;
  border-radius: 4px;
  overflow: hidden;
}
.seg button {
  border: none;
  background: #fff;
  padding: 5px 10px;
  font: inherit;
  cursor: pointer;
}
.seg button.on {
  background: #e1ebf7;
  color: #0f6cbd;
  font-weight: 600;
}
.view {
  color: #616161;
}
.grid-wrap {
  flex: 1;
  overflow: auto;
}
.head {
  display: flex;
  position: sticky;
  top: 0;
  background: #fff;
  z-index: 3;
  border-bottom: 1px solid #e0e0e0;
}
.gutter {
  width: 56px;
  flex: none;
}
.dayhead {
  flex: 1;
  padding: 8px 10px;
  color: #424242;
  border-left: 1px solid #f0f0f0;
}
.dayhead b {
  font-size: 1.2rem;
  font-weight: 600;
  margin-right: 4px;
}
.dayhead.today {
  color: #0f6cbd;
}
.dayhead.today b {
  background: #0f6cbd;
  color: #fff;
  border-radius: 50%;
  padding: 2px 6px;
}
.body {
  display: flex;
}
.hour {
  font-size: 0.68rem;
  color: #707070;
  text-align: right;
  padding-right: 6px;
  transform: translateY(-6px);
}
.day {
  flex: 1;
  position: relative;
  border-left: 1px solid #f0f0f0;
  cursor: cell;
}
.day.today {
  background: #f7fbff;
}
.line {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1px solid #f0f0f0;
  pointer-events: none;
}
.event {
  position: absolute;
  background: color-mix(in srgb, var(--c) 16%, #fff);
  border-left: 3px solid var(--c);
  border-radius: 4px;
  padding: 3px 6px;
  font-size: 0.72rem;
  overflow: hidden;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  z-index: 1;
}
.event:hover {
  background: color-mix(in srgb, var(--c) 26%, #fff);
}
.event b {
  font-weight: 600;
  color: #242424;
}
.event span {
  color: #424242;
}
.event .who {
  color: #707070;
}
.now {
  position: absolute;
  left: -4px;
  right: 0;
  border-top: 2px solid #c50f1f;
  z-index: 2;
  pointer-events: none;
}
.now::before {
  content: '';
  position: absolute;
  left: -2px;
  top: -6px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #c50f1f;
}
</style>
