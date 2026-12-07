<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { personForRole } from '@/data/people'
import { ROLES, type RoleId } from '@/data/roles'
import { isTeamRole } from '@/data/teams'
import { REPEATS, type Repeat } from '@/logic/recurrence'
import { MEETING_TYPES, ROOMS, useCalendarStore, type CalendarEvent, type MeetingType } from '@/stores/calendar'
import { formatTime, WEEK_DAYS } from '@/stores/clock'
import { useGameStore } from '@/stores/game'

const props = defineProps<{ event?: CalendarEvent; day?: number; start?: number }>()
const emit = defineEmits<{ close: [] }>()
const cal = useCalendarStore()
const game = useGameStore()

const editing = !!props.event
/** Seul l'organisateur modifie une réunion existante ; les autres la consultent. */
const readOnly = computed(() => editing && (props.event!.organizer !== game.roleId || !game.concernsMe(props.event!.team)))

const form = reactive({
  title: props.event?.title ?? '',
  type: (props.event?.type ?? 'daily') as MeetingType,
  day: props.event?.day ?? props.day ?? 0,
  repeat: (props.event?.repeat ?? (props.event ? 'none' : 'daily')) as Repeat,
  start: props.event?.start ?? props.start ?? 9 * 60,
  duration: props.event?.duration ?? 30,
  room: props.event?.room ?? ROOMS[0],
  attendees: [...(props.event?.attendees ?? [game.roleId])] as RoleId[],
})

const STARTS = Array.from({ length: (19 - 8) * 4 }, (_, i) => 8 * 60 + i * 15)
const DURATIONS = [15, 30, 45, 60, 90, 120, 180]

const conflict = computed(() => cal.roomConflict(form.day, form.start, form.duration, form.room, props.event?.id, form.repeat))

// Nouvel événement : un daily se répète par défaut, les autres réunions non (tant qu'on n'a pas choisi soi-même).
let repeatTouched = !!props.event
watch(
  () => form.type,
  (t) => {
    if (!repeatTouched) form.repeat = t === 'daily' ? 'daily' : 'none'
  },
)
const recurring = computed(() => editing && props.event!.repeat === 'daily')
const valid = computed(() => form.title.trim() && form.attendees.length && !conflict.value)

function toggle(r: RoleId) {
  const i = form.attendees.indexOf(r)
  if (i >= 0) form.attendees.splice(i, 1)
  else form.attendees.push(r)
}

function save() {
  if (!valid.value || readOnly.value) return
  const data = { ...form, title: form.title.trim(), attendees: [...form.attendees] }
  if (editing) cal.update(props.event!.id, data)
  // Une réunion créée par un membre d'équipe est celle de son équipe ; au pôle transverse, commune.
  else cal.add({ ...data, organizer: game.roleId, ...(isTeamRole(game.roleId) ? { team: game.teamId } : {}) })
  emit('close')
}

function remove() {
  if (props.event && !readOnly.value) cal.remove(props.event.id)
  emit('close')
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <form class="dialog" @submit.prevent="save">
      <header>
        <span>{{ editing ? (readOnly ? 'Détails de la réunion' : 'Modifier la réunion') : 'Nouvel événement' }}</span>
        <button type="button" class="x" @click="emit('close')">✕</button>
      </header>
      <fieldset :disabled="readOnly">
        <input v-model="form.title" class="title" placeholder="Ajouter un titre" />
        <div class="row">
          <label>Type</label>
          <select v-model="form.type">
            <option v-for="t in MEETING_TYPES" :key="t.id" :value="t.id">{{ t.label }}</option>
          </select>
        </div>
        <div class="row">
          <label>Quand</label>
          <select v-model.number="form.day">
            <option v-for="(d, i) in WEEK_DAYS" :key="d" :value="i">{{ d }}</option>
          </select>
          <select v-model.number="form.start">
            <option v-for="s in STARTS" :key="s" :value="s">{{ formatTime(s) }}</option>
          </select>
          <select v-model.number="form.duration">
            <option v-for="d in DURATIONS" :key="d" :value="d">{{ d < 60 ? d + ' min' : d / 60 + ' h' }}</option>
          </select>
        </div>
        <div class="row">
          <label>Répétition</label>
          <select v-model="form.repeat" @change="repeatTouched = true">
            <option v-for="r in REPEATS" :key="r.id" :value="r.id">{{ r.label }}</option>
          </select>
          <small v-if="form.repeat === 'daily'" class="hint">à partir du {{ WEEK_DAYS[form.day]!.toLowerCase() }}</small>
        </div>
        <div class="row">
          <label>Lieu</label>
          <select v-model="form.room">
            <option v-for="r in ROOMS" :key="r">{{ r }}</option>
          </select>
        </div>
        <p v-if="conflict" class="warn">⚠ {{ form.room }} est déjà réservée sur ce créneau{{ form.repeat === 'daily' ? ' un des jours' : '' }} (« {{ conflict.title }} »).</p>
        <div class="row top">
          <label>Participants</label>
          <div class="people">
            <label v-for="r in ROLES" :key="r.id" class="person">
              <input type="checkbox" :checked="form.attendees.includes(r.id)" @change="toggle(r.id)" />
              <span class="dot" :style="{ background: r.color }" />{{ personForRole(r.id, game.teamId).name }} <small>{{ r.court }}</small>
            </label>
          </div>
        </div>
      </fieldset>
      <p v-if="editing" class="org">Organisateur : {{ personForRole(event!.organizer, event!.team ?? game.teamId).name }}</p>
      <footer>
        <button v-if="editing && !readOnly" type="button" class="danger" @click="remove">{{ recurring ? 'Supprimer la série' : 'Supprimer' }}</button>
        <span class="spacer" />
        <button type="button" class="ghost" @click="emit('close')">{{ readOnly ? 'Fermer' : 'Annuler' }}</button>
        <button v-if="!readOnly" type="submit" class="primary" :disabled="!valid">Enregistrer</button>
      </footer>
    </form>
  </div>
</template>

<style scoped>
.overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.25);
  display: grid;
  place-items: center;
  z-index: 10;
}
.dialog {
  width: min(560px, 94%);
  max-height: 94%;
  overflow: auto;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.3);
  padding: 16px 20px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  font-size: 1rem;
  margin-bottom: 12px;
}
.x {
  border: none;
  background: none;
  cursor: pointer;
  font-size: 1rem;
}
fieldset {
  border: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.title {
  font: inherit;
  font-size: 1.05rem;
  border: none;
  border-bottom: 2px solid #0f6cbd;
  padding: 6px 2px;
  outline: none;
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.row.top {
  align-items: flex-start;
}
.row > label {
  width: 90px;
  color: #616161;
  flex: none;
}
select {
  font: inherit;
  padding: 5px 8px;
  border: 1px solid #d1d1d1;
  border-radius: 4px;
  background: #fff;
}
.people {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 12px;
}
.person {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.person small {
  color: #707070;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.hint {
  color: #707070;
}
.warn {
  color: #c50f1f;
  font-size: 0.78rem;
}
.org {
  color: #616161;
  margin-top: 10px;
  font-size: 0.78rem;
}
footer {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}
.spacer {
  flex: 1;
}
footer button {
  font: inherit;
  padding: 7px 14px;
  border-radius: 4px;
  cursor: pointer;
}
.primary {
  background: #0f6cbd;
  color: #fff;
  border: none;
  font-weight: 600;
}
.primary:disabled {
  opacity: 0.45;
  cursor: default;
}
.ghost {
  background: #fff;
  border: 1px solid #d1d1d1;
}
.danger {
  background: #fff;
  border: 1px solid #c50f1f;
  color: #c50f1f;
}
</style>
