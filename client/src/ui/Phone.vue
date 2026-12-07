<script setup lang="ts">
import { occursOn } from '@/logic/recurrence'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { IconName } from '@/data/icons'
import { initials } from '@/data/people'
import { hhmm } from '@/logic/rooms'
import { isInvited, meetingType, useCalendarStore } from '@/stores/calendar'
import { useChatStore } from '@/stores/chat'
import { SPRINT, useClockStore } from '@/stores/clock'
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import Icon from './Icon.vue'

/** Téléphone façon Android : écran d'accueil, applis Messages / Mail / Agenda, barre de gestes. */
type Screen = 'home' | 'messages' | 'mail' | 'read' | 'agenda'

const game = useGameStore()
const mail = useMailStore()
const clock = useClockStore()
const calendar = useCalendarStore()
const chat = useChatStore()

const screen = ref<Screen>('home')
const readId = ref<string | null>(null)
const input = useTemplateRef<HTMLInputElement>('input')

const APPS: { id: Screen; nom: string; icon: IconName; bg: string }[] = [
  { id: 'messages', nom: 'Messages', icon: 'chat', bg: '#2f9e44' },
  { id: 'mail', nom: 'Mail', icon: 'mail', bg: '#1971c2' },
  { id: 'agenda', nom: 'Agenda', icon: 'cal', bg: '#e8590c' },
]

const inbox = computed(() => mail.inFolder('inbox'))
const current = computed(() => (readId.value ? mail.find(readId.value) : undefined))
const today = computed(() =>
  calendar.events
    .filter((e) => occursOn(e, clock.day) && isInvited(e, game.roleId, game.teamId))
    .sort((a, b) => a.start - b.start),
)
const nextMeeting = computed(() => today.value.find((e) => e.start + e.duration > clock.minutes))
const lastMessage = computed(() => chat.log[chat.log.length - 1])

const TITLES: Record<Screen, string> = { home: '', messages: 'Équipe', mail: 'Boîte de réception', read: '', agenda: 'Agenda' }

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
</script>

<template>
  <div class="device">
    <div class="screen" :class="{ home: screen === 'home' }">
      <!-- Barre d'état : heure à gauche, poinçon caméra au centre, réseau / batterie à droite. -->
      <div class="statusbar">
        <span>{{ clock.label }}</span>
        <span class="punch" />
        <span class="sys">
          <svg viewBox="0 0 24 24" width="13" height="13"><path fill="currentColor" d="M12 20 1.5 8.5a15 15 0 0 1 21 0z" /></svg>
          <svg viewBox="0 0 24 24" width="13" height="13"><path fill="currentColor" d="M3 21h3v-4H3zm5 0h3v-8H8zm5 0h3V9h-3zm5 0h3V4h-3z" /></svg>
          <span class="batt"><i style="width: 82%" /></span>
        </span>
      </div>

      <!-- Accueil -->
      <div v-if="screen === 'home'" class="launcher">
        <div class="glance">
          <span class="g-date">{{ clock.dayLabel }} · Sprint {{ SPRINT }}</span>
          <span class="g-clock">{{ clock.label }}</span>
          <button v-if="nextMeeting" class="g-next" @click="open('agenda')">
            <Icon name="cal" :size="13" /> {{ hhmm(nextMeeting.start) }} · {{ nextMeeting.title }}
          </button>
        </div>

        <button v-if="mail.unread" class="notif" @click="open('mail')">
          <span class="n-ico" style="background: #1971c2"><Icon name="mail" :size="14" /></span>
          <span class="n-txt"><b>Mail</b><span>{{ mail.unread }} message{{ mail.unread > 1 ? 's' : '' }} non lu{{ mail.unread > 1 ? 's' : '' }}</span></span>
        </button>
        <button v-if="lastMessage" class="notif" @click="open('messages')">
          <span class="n-ico" style="background: #2f9e44"><Icon name="chat" :size="14" /></span>
          <span class="n-txt"><b>{{ lastMessage.who }}</b><span>{{ lastMessage.text }}</span></span>
        </button>

        <div class="spacer" />
        <div class="dock">
          <button v-for="a in APPS" :key="a.id" class="app" @click="open(a.id)">
            <span class="ico" :style="{ background: a.bg }">
              <Icon :name="a.icon" :size="22" />
              <i v-if="a.id === 'mail' && mail.unread" class="dot" />
            </span>
            <span class="lbl">{{ a.nom }}</span>
          </button>
        </div>
      </div>

      <!-- Applis -->
      <template v-else>
        <div class="appbar">
          <button class="icon-btn" title="Retour" @click="back"><Icon name="back" :size="20" /></button>
          <span class="appttl">{{ TITLES[screen] }}</span>
          <span v-if="screen === 'mail' && mail.unread" class="chip">{{ mail.unread }} non lus</span>
        </div>

        <div class="content">
          <template v-if="screen === 'mail'">
            <button v-for="m in inbox" :key="m.id" class="mrow" :class="{ unread: !m.read }" @click="read(m.id)">
              <span class="av" :style="{ background: m.fromColor }">{{ initials(m.fromName) }}</span>
              <span class="mtxt">
                <span class="mtop"><b>{{ m.fromName }}</b><small>{{ when(m.at) }}</small></span>
                <span class="subj">{{ m.subject }}</span>
                <span class="prev">{{ m.body.slice(0, 60) }}</span>
              </span>
            </button>
            <div v-if="!inbox.length" class="empty">Aucun mail</div>
          </template>

          <div v-else-if="screen === 'read' && current" class="reader">
            <h3>{{ current.subject }}</h3>
            <div class="from">
              <span class="av" :style="{ background: current.fromColor }">{{ initials(current.fromName) }}</span>
              <span class="col"><b>{{ current.fromName }}</b><small>à moi · {{ when(current.at) }}</small></span>
            </div>
            <p>{{ current.body }}</p>
            <small class="hint">Pour répondre, ouvre Outlook sur un poste ou ton portable.</small>
          </div>

          <template v-else-if="screen === 'agenda'">
            <div class="dayhead">{{ clock.dayLabel }} <small>{{ today.length }} événement{{ today.length > 1 ? 's' : '' }}</small></div>
            <div
              v-for="e in today"
              :key="e.id"
              class="ev"
              :class="{ past: status(e) === 'Terminée' }"
              :style="{ '--c': meetingType(e.type).color }"
            >
              <span class="evtime">{{ hhmm(e.start) }}<small>{{ hhmm(e.start + e.duration) }}</small></span>
              <span class="evcard">
                <b>{{ e.title }}</b>
                <span><Icon name="pin" :size="11" /> {{ e.room }}</span>
                <small :class="{ live: status(e) === 'En cours' }">{{ status(e) }}</small>
              </span>
            </div>
            <div v-if="!today.length" class="empty">Aucune réunion aujourd’hui</div>
          </template>

          <div v-else-if="screen === 'messages'" class="thread">
            <div v-if="!chat.log.length" class="empty">Messages de l’équipe (locaux pour l’instant)</div>
            <div v-for="(m, i) in chat.log" :key="i" class="bubble" :class="{ me: m.who === 'Moi' }">{{ m.text }}</div>
          </div>
        </div>

        <form v-if="screen === 'messages'" class="compose" @submit.prevent="chat.send()">
          <input ref="input" v-model="chat.input" placeholder="Message texte" autocomplete="off" />
          <button type="submit" class="send" title="Envoyer"><Icon name="send" :size="16" /></button>
        </form>
      </template>

      <!-- Barre de gestes : retour à l'accueil. -->
      <button class="gesture" title="Accueil" @click="screen = 'home'"><i /></button>
    </div>
  </div>
</template>

<style scoped>
.device {
  position: absolute;
  right: 104px;
  bottom: 24px;
  width: 290px;
  height: 590px;
  padding: 8px;
  border-radius: 34px;
  background: #0b0d10;
  border: 2px solid #3a414b;
  box-shadow:
    inset 0 0 0 2px #1d2127,
    0 24px 60px rgba(0, 0, 0, 0.55);
  pointer-events: auto;
  cursor: auto;
  z-index: 4;
  font-family: Roboto, 'Segoe UI', system-ui, sans-serif;
}
.screen {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 27px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: #121418;
  color: #e6e8eb;
}
.screen.home {
  background:
    radial-gradient(120% 70% at 0% 0%, #3a3f6b 0%, transparent 60%),
    radial-gradient(120% 80% at 100% 100%, #6b4a2b 0%, transparent 60%),
    #1a1d26;
}
button {
  font-family: inherit;
  cursor: pointer;
}

/* Barre d'état */
.statusbar {
  position: relative;
  height: 30px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px;
  font-size: 12px;
  font-weight: 500;
}
.punch {
  position: absolute;
  left: 50%;
  top: 9px;
  width: 11px;
  height: 11px;
  margin-left: -5.5px;
  border-radius: 50%;
  background: #000;
  box-shadow: 0 0 0 1px #2a2e35;
}
.sys {
  display: flex;
  align-items: center;
  gap: 4px;
}
.batt {
  width: 18px;
  height: 9px;
  border: 1.5px solid currentColor;
  border-radius: 2px;
  padding: 1px;
  display: flex;
}
.batt i {
  background: currentColor;
  border-radius: 1px;
}

/* Accueil */
.launcher {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 18px 14px 4px;
  gap: 8px;
  min-height: 0;
}
.glance {
  display: flex;
  flex-direction: column;
  padding: 0 6px 10px;
}
.g-date {
  font-size: 13px;
  color: #cfd3da;
}
.g-clock {
  font-size: 54px;
  font-weight: 300;
  line-height: 1.05;
  letter-spacing: -1px;
}
.g-next {
  align-self: flex-start;
  margin-top: 6px;
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.12);
  border: none;
  border-radius: 14px;
  padding: 5px 10px;
  color: #fff;
  font-size: 11px;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.notif {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(30, 33, 40, 0.85);
  border: none;
  border-radius: 18px;
  padding: 10px 12px;
  color: inherit;
  text-align: left;
}
.n-ico {
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #fff;
}
.n-txt {
  display: flex;
  flex-direction: column;
  min-width: 0;
  font-size: 12px;
}
.n-txt span {
  color: #aeb4bd;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.spacer {
  flex: 1;
}
.dock {
  display: flex;
  justify-content: space-around;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 26px;
  padding: 10px 6px 8px;
}
.app {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  background: none;
  border: none;
  color: #fff;
  width: 70px;
}
.ico {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
}
.app:hover .ico {
  filter: brightness(1.15);
}
.dot {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #ef4444;
  border: 2px solid #1a1d26;
}
.lbl {
  font-size: 11px;
}

/* Applis */
.appbar {
  height: 50px;
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
}
.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: none;
  color: inherit;
  display: grid;
  place-items: center;
}
.icon-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}
.appttl {
  flex: 1;
  font-size: 17px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.chip {
  font-size: 11px;
  background: #2b3a55;
  color: #b9d1ff;
  border-radius: 10px;
  padding: 3px 8px;
}
.content {
  flex: 1;
  overflow: auto;
  min-height: 0;
  padding: 0 0 8px;
}
.empty {
  padding: 30px 16px;
  text-align: center;
  font-size: 12px;
  color: #8a919b;
}

/* Mail */
.mrow {
  width: 100%;
  display: flex;
  gap: 10px;
  padding: 9px 14px;
  background: none;
  border: none;
  color: inherit;
  text-align: left;
}
.mrow:hover {
  background: rgba(255, 255, 255, 0.05);
}
.av {
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
}
.mtxt {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  font-size: 12px;
  color: #aeb4bd;
}
.mtop {
  display: flex;
  justify-content: space-between;
  gap: 6px;
}
.mtop b {
  font-weight: 500;
  color: #e6e8eb;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mtop small {
  font-size: 11px;
  flex: none;
}
.subj,
.prev {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.unread .mtop b,
.unread .subj {
  font-weight: 700;
  color: #fff;
}
.unread .mtop small {
  color: #8ab4f8;
  font-weight: 700;
}
.reader {
  padding: 4px 16px 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 13px;
}
.reader h3 {
  font-size: 18px;
  font-weight: 400;
  margin: 0;
}
.from {
  display: flex;
  gap: 10px;
  align-items: center;
}
.from .col {
  display: flex;
  flex-direction: column;
}
.from small {
  color: #8a919b;
  font-size: 11px;
}
.reader p {
  line-height: 1.5;
  white-space: pre-line;
  margin: 0;
}
.hint {
  font-size: 11px;
  color: #8a919b;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 10px;
  padding: 8px 10px;
}

/* Agenda */
.dayhead {
  padding: 2px 16px 10px;
  font-size: 14px;
  font-weight: 500;
}
.dayhead small {
  color: #8a919b;
  font-weight: 400;
  margin-left: 6px;
}
.ev {
  display: flex;
  gap: 10px;
  padding: 0 14px 8px;
}
.evtime {
  width: 40px;
  flex: none;
  display: flex;
  flex-direction: column;
  font-size: 12px;
  padding-top: 8px;
}
.evtime small {
  color: #8a919b;
  font-size: 10px;
}
.evcard {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: color-mix(in srgb, var(--c) 28%, #1c1f25);
  border-left: 4px solid var(--c);
  border-radius: 10px;
  padding: 8px 10px;
  font-size: 12px;
}
.evcard span {
  display: flex;
  align-items: center;
  gap: 3px;
  color: #cfd3da;
}
.evcard small {
  color: #aeb4bd;
  font-size: 11px;
}
.evcard small.live {
  color: #4ade80;
  font-weight: 700;
}
.ev.past {
  opacity: 0.5;
}

/* Messages */
.thread {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px 12px;
}
.bubble {
  align-self: flex-start;
  max-width: 80%;
  background: #2a2f37;
  border-radius: 18px 18px 18px 4px;
  padding: 8px 12px;
  font-size: 13px;
  line-height: 1.35;
}
.bubble.me {
  align-self: flex-end;
  background: #0b57d0;
  color: #fff;
  border-radius: 18px 18px 4px 18px;
}
.compose {
  display: flex;
  gap: 6px;
  padding: 6px 10px 4px;
}
.compose input {
  flex: 1;
  min-width: 0;
  background: #22262d;
  border: none;
  border-radius: 20px;
  color: inherit;
  font: inherit;
  font-size: 13px;
  padding: 9px 14px;
  outline: none;
}
.compose input:focus {
  box-shadow: inset 0 0 0 1px #8ab4f8;
}
.send {
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 50%;
  border: none;
  background: #0b57d0;
  color: #fff;
  display: grid;
  place-items: center;
}

/* Barre de gestes */
.gesture {
  height: 20px;
  flex: none;
  background: none;
  border: none;
  display: grid;
  place-items: center;
}
.gesture i {
  width: 96px;
  height: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.75);
}
</style>
