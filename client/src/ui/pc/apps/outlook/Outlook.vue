<script setup lang="ts">
import { ref } from 'vue'
import { personForRole } from '@/data/people'
import { useGameStore } from '@/stores/game'
import { useMailStore } from '@/stores/mail'
import Icon from '../../../Icon.vue'
import Avatar from '../common/Avatar.vue'
import CalendarView from './CalendarView.vue'
import MailView from './MailView.vue'

const game = useGameStore()
const mail = useMailStore()
const module = ref<'mail' | 'calendar'>('mail')
const search = ref('')
</script>

<template>
  <div class="outlook">
    <header class="top">
      <span class="waffle"><i v-for="n in 9" :key="n" /></span>
      <span class="brand">Outlook</span>
      <label class="search">
        <Icon name="search" :size="15" />
        <input v-model="search" placeholder="Rechercher" />
      </label>
      <span class="spacer" />
      <Avatar :name="personForRole(game.roleId).name" :color="personForRole(game.roleId).color" :size="30" />
    </header>
    <div class="main">
      <nav class="rail">
        <button :class="{ on: module === 'mail' }" title="Courrier" @click="module = 'mail'">
          <Icon name="mail" :size="20" />
          <span v-if="mail.unread" class="badge">{{ mail.unread }}</span>
          <small>Courrier</small>
        </button>
        <button :class="{ on: module === 'calendar' }" title="Calendrier" @click="module = 'calendar'">
          <Icon name="cal" :size="20" />
          <small>Calendrier</small>
        </button>
      </nav>
      <MailView v-if="module === 'mail'" :search="search" />
      <CalendarView v-else />
    </div>
  </div>
</template>

<style scoped>
.outlook {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f5f5f5;
  color: #242424;
  font-family: 'Segoe UI', system-ui, sans-serif;
  font-size: 0.82rem;
}
.top {
  height: 46px;
  background: #0f6cbd;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 14px;
  flex: none;
}
.waffle {
  display: grid;
  grid-template-columns: repeat(3, 4px);
  gap: 3px;
}
.waffle i {
  width: 4px;
  height: 4px;
  background: #fff;
  border-radius: 1px;
}
.brand {
  font-weight: 600;
  font-size: 1rem;
  width: 150px;
}
.search {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff;
  color: #616161;
  border-radius: 4px;
  padding: 0 10px;
  height: 30px;
  width: min(460px, 40%);
}
.search input {
  border: none;
  outline: none;
  flex: 1;
  font: inherit;
  color: #242424;
}
.spacer {
  flex: 1;
}
.main {
  flex: 1;
  display: flex;
  min-height: 0;
}
.rail {
  width: 64px;
  background: #ebebeb;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 8px;
  gap: 4px;
  flex: none;
}
.rail button {
  position: relative;
  width: 56px;
  padding: 7px 0 5px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  border: none;
  background: none;
  color: #424242;
  border-radius: 6px;
  cursor: pointer;
}
.rail button small {
  font-size: 0.62rem;
}
.rail button:hover {
  background: #e0e0e0;
}
.rail button.on {
  color: #0f6cbd;
  background: #fff;
}
.badge {
  position: absolute;
  top: 3px;
  right: 8px;
  background: #0f6cbd;
  color: #fff;
  font-size: 0.6rem;
  font-weight: 700;
  border-radius: 8px;
  padding: 0 5px;
}
</style>
