<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { IconName } from '@/data/icons'
import { initials } from '@/data/people'
import { hhmm } from '@/logic/rooms'
import { useCalendarStore } from '@/stores/calendar'
import { useChatStore } from '@/stores/chat'
import { useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import Icon from './Icon.vue'

type Screen = 'home' | 'mail' | 'read' | 'agenda' | 'messages'

const game = useGameStore()
const mail = useMailStore()
const clock = useClockStore()
const calendar = useCalendarStore()
const chat = useChatStore()

const screen = ref<Screen>('home')
const readId = ref<string | null>(null)
const input = useTemplateRef<HTMLInputElement>('input')

const inbox = computed(() => mail.inFolder('inbox'))
const current = computed(() => (readId.value ? mail.find(readId.value) : undefined))
const today = computed(() =>
  calendar.events
    .filter((e) => e.day === clock.day && e.attendees.includes(game.roleId))
    .sort((a, b) => a.start - b.start),
)
const nextMeeting = computed(() => today.value.find((e) => e.start + e.duration > clock.minutes))

const APPS: { id: Screen; nom: string; icon: IconName; tint: string }[] = [
  { id: 'mail', nom: 'Mail', icon: 'mail', tint: '#0f6cbd' },
  { id: 'agenda', nom: 'Agenda', icon: 'cal', tint: '#e8590c' },
  { id: 'messages', nom: 'Messages', icon: 'chat', tint: '#2f9e44' },
]

function open(s: Screen) {
  screen.value = s
  if (s === 'messages') nextTick(() => input.value?.focus())
}
function read(id: string) {
  readId.value = id
  mail.markRead(id)
  screen.value = 'read'
}
function back() {
  screen.value = screen.value === 'read' ? 'mail' : 'home'
}
const when = (at: number) => (at < 0 ? 'Hier' : hhmm(at))
function status(e: { start: number; duration: number }) {
  if (clock.minutes >= e.start + e.duration) return 'Terminée'
  if (clock.minutes >= e.start) return 'En cours'
  return `Dans ${e.start - clock.minutes} min`
}
const title = computed(() => ({ home: '', mail: 'Boîte de réception', read: 'Mail', agenda: `Aujourd’hui — ${clock.dayLabel}`, messages: 'Équipe' })[screen.value])
</script>

<template>
  <div class="phone-wrap">
    <div class="phone">
      <div class="statusbar">
        <b>{{ clock.label }}</b>
        <span class="notch" />
        <span>4G ▮▮▮ 82 %</span>
      </div>

      <div v-if="screen === 'home'" class="home">
        <div class="clock">{{ clock.label }}</div>
        <div class="date">{{ clock.dayLabel }}</div>
        <div v-if="nextMeeting" class="widget" @click="open('agenda')">
          <small>Prochaine réunion · {{ hhmm(nextMeeting.start) }}</small>
          <b>{{ nextMeeting.title }}</b>
          <span>{{ nextMeeting.room }}</span>
        </div>
        <div class="apps">
          <button v-for="a in APPS" :key="a.id" class="app" :data-app="a.id" @click="open(a.id)">
            <span class="glyph" :style="{ background: a.tint }"><Icon :name="a.icon" :size="24" /></span>
            <span>{{ a.nom }}</span>
            <b v-if="a.id === 'mail' && mail.unread" class="count">{{ mail.unread }}</b>
          </button>
        </div>
      </div>

      <template v-else>
        <div class="appbar">
          <button class="back" @click="back"><Icon name="back" :size="18" /></button>
          <b>{{ title }}</b>
        </div>
        <div class="body">
          <template v-if="screen === 'mail'">
            <div v-for="m in inbox" :key="m.id" class="mrow" :class="{ unread: !m.read }" @click="read(m.id)">
              <span class="av" :style="{ background: m.fromColor }">{{ initials(m.fromName) }}</span>
              <div class="mtxt">
                <div class="mtop"><b>{{ m.fromName }}</b><small>{{ when(m.at) }}</small></div>
                <div class="subj">{{ m.subject }}</div>
                <div class="prev">{{ m.body.slice(0, 70) }}</div>
              </div>
            </div>
            <div v-if="!inbox.length" class="empty">Aucun mail.</div>
          </template>

          <div v-else-if="screen === 'read' && current" class="reader">
            <h3>{{ current.subject }}</h3>
            <div class="from">
              <span class="av" :style="{ background: current.fromColor }">{{ initials(current.fromName) }}</span>
              <div><b>{{ current.fromName }}</b><small>{{ current.fromEmail }} · {{ when(current.at) }}</small></div>
            </div>
            <p>{{ current.body }}</p>
            <small class="hint">Pour répondre, ouvre Outlook sur un poste ou ton portable.</small>
          </div>

          <template v-else-if="screen === 'agenda'">
            <div v-for="e in today" :key="e.id" class="ev" :class="{ past: status(e) === 'Terminée' }">
              <div class="evtime">{{ hhmm(e.start) }}<small>{{ hhmm(e.start + e.duration) }}</small></div>
              <div class="evtxt">
                <b>{{ e.title }}</b>
                <span><Icon name="pin" :size="12" /> {{ e.room }}</span>
                <small :class="{ live: status(e) === 'En cours' }">{{ status(e) }}</small>
              </div>
            </div>
            <div v-if="!today.length" class="empty">Aucune réunion aujourd’hui.</div>
          </template>

          <template v-else-if="screen === 'messages'">
            <div class="chatlog">
              <div v-if="!chat.log.length" class="empty">Messages de l’équipe (locaux pour l’instant).</div>
              <div v-for="(m, i) in chat.log" :key="i" class="bubble" :class="{ me: m.who === 'Moi' }">{{ m.text }}</div>
            </div>
          </template>
        </div>
        <form v-if="screen === 'messages'" class="compose" @submit.prevent="chat.send()">
          <input ref="input" v-model="chat.input" placeholder="Message…" autocomplete="off" />
          <button type="submit">↑</button>
        </form>
      </template>

      <button class="homebar" title="Accueil" @click="screen = 'home'" />
    </div>
    <div class="tip">Échap ou 2 pour ranger le téléphone</div>
  </div>
</template>

<style scoped>
.phone-wrap {
  position: absolute;
  right: 28px;
  bottom: 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  pointer-events: auto;
  cursor: auto;
  z-index: 36;
}
.phone {
  width: 300px;
  height: min(600px, 82vh);
  background: #f4f5f7;
  border: 10px solid #121417;
  border-radius: 34px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  color: #1b2430;
  position: relative;
}
.statusbar {
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  font-size: 0.68rem;
  background: #121417;
  color: #fff;
}
.notch {
  width: 70px;
  height: 14px;
  background: #000;
  border-radius: 8px;
}
.home {
  flex: 1;
  background: linear-gradient(160deg, #0b3b4a, #12b5a6 70%, #7fd8cf);
  color: #fff;
  padding: 26px 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.clock {
  font-size: 3rem;
  font-weight: 300;
  line-height: 1;
}
.date {
  font-size: 0.85rem;
  opacity: 0.85;
  margin-bottom: 18px;
}
.widget {
  align-self: stretch;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 14px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  cursor: pointer;
  margin-bottom: 22px;
}
.widget small,
.widget span {
  font-size: 0.7rem;
  opacity: 0.85;
}
.widget b {
  font-size: 0.86rem;
}
.apps {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  align-self: stretch;
}
.app {
  position: relative;
  background: none;
  border: none;
  color: #fff;
  font: inherit;
  font-size: 0.7rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}
.glyph {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.25);
}
.count {
  position: absolute;
  top: -5px;
  right: 8px;
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border-radius: 10px;
  background: #e03131;
  font-size: 0.66rem;
  display: grid;
  place-items: center;
}
.appbar {
  height: 44px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  background: #fff;
  border-bottom: 1px solid #e3e8ef;
  font-size: 0.9rem;
}
.back {
  border: none;
  background: none;
  cursor: pointer;
  color: #0f6cbd;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
}
.body {
  flex: 1;
  overflow: auto;
  background: #fff;
}
.mrow {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #eef1f5;
  cursor: pointer;
}
.mrow:hover {
  background: #f6f8fb;
}
.mrow.unread .subj {
  font-weight: 700;
}
.mrow.unread {
  box-shadow: inset 3px 0 0 #0f6cbd;
}
.av {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  flex: none;
  display: grid;
  place-items: center;
  color: #fff;
  font-size: 0.72rem;
  font-weight: 700;
}
.mtxt {
  min-width: 0;
  flex: 1;
}
.mtop {
  display: flex;
  justify-content: space-between;
  font-size: 0.78rem;
}
.mtop small {
  color: #8a94a6;
}
.subj,
.prev {
  font-size: 0.74rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.prev {
  color: #8a94a6;
}
.reader {
  padding: 14px;
  font-size: 0.8rem;
  line-height: 1.55;
}
.reader h3 {
  font-size: 0.95rem;
  margin-bottom: 10px;
}
.from {
  display: flex;
  gap: 9px;
  align-items: center;
  margin-bottom: 12px;
}
.from small {
  display: block;
  color: #8a94a6;
  font-size: 0.68rem;
}
.reader p {
  white-space: pre-line;
  margin-bottom: 12px;
}
.hint {
  color: #8a94a6;
}
.ev {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #eef1f5;
}
.ev.past {
  opacity: 0.5;
}
.evtime {
  width: 44px;
  font-weight: 700;
  font-size: 0.8rem;
}
.evtime small {
  display: block;
  font-weight: 400;
  color: #8a94a6;
}
.evtxt {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.78rem;
  border-left: 3px solid #e8590c;
  padding-left: 8px;
}
.evtxt span {
  display: flex;
  align-items: center;
  gap: 3px;
  color: #44506a;
}
.evtxt small {
  color: #8a94a6;
}
.evtxt small.live {
  color: #2f9e44;
  font-weight: 700;
}
.chatlog {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bubble {
  align-self: flex-start;
  background: #eef1f5;
  border-radius: 14px;
  padding: 6px 11px;
  font-size: 0.78rem;
  max-width: 80%;
}
.bubble.me {
  align-self: flex-end;
  background: #12b5a6;
  color: #042b27;
}
.compose {
  display: flex;
  gap: 6px;
  padding: 8px;
  background: #fff;
  border-top: 1px solid #e3e8ef;
}
.compose input {
  flex: 1;
  border: 1px solid #d6dce6;
  border-radius: 16px;
  padding: 6px 12px;
  font: inherit;
  font-size: 0.8rem;
  outline: none;
}
.compose button {
  width: 32px;
  border: none;
  border-radius: 50%;
  background: #12b5a6;
  color: #042b27;
  font-weight: 800;
  cursor: pointer;
}
.empty {
  padding: 18px;
  color: #8a94a6;
  font-size: 0.78rem;
  text-align: center;
}
.homebar {
  position: absolute;
  bottom: 5px;
  left: 50%;
  transform: translateX(-50%);
  width: 100px;
  height: 5px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.35);
  border: none;
  cursor: pointer;
}
.tip {
  font-size: 0.68rem;
  color: #d8d6d0;
  background: var(--panel);
  padding: 3px 9px;
  border-radius: var(--radius);
}
</style>
