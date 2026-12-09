<script setup lang="ts">
import RequestReply from '../common/RequestReply.vue'
import CampaignReply from '@/ui/campaign/CampaignReply.vue'
import { computed, ref } from 'vue'
import type { IconName } from '@/data/icons'
import { useMailStore, type Mail, type MailFolder } from '@/stores/mail'
import Icon from '../../../Icon.vue'
import Avatar from '../common/Avatar.vue'
import { mailTime } from '../common/format'

const props = defineProps<{ search: string }>()
const mail = useMailStore()

const FOLDERS: { id: MailFolder; label: string; icon: IconName }[] = [
  { id: 'inbox', label: 'Boîte de réception', icon: 'inbox' },
  { id: 'junk', label: 'Courrier indésirable', icon: 'alert' },
  { id: 'drafts', label: 'Brouillons', icon: 'draft' },
  { id: 'sent', label: 'Éléments envoyés', icon: 'send' },
  { id: 'trash', label: 'Éléments supprimés', icon: 'trash' },
]

const folder = ref<MailFolder>('inbox')
const selectedId = ref<string | null>(null)
const composing = ref(false)
const draft = ref({ to: '', subject: '', body: '' })

const list = computed(() => {
  const q = props.search.trim().toLowerCase()
  const items = mail.inFolder(folder.value)
  if (!q) return items
  return items.filter((m) => (m.subject + m.fromName + m.body).toLowerCase().includes(q))
})
const selected = computed(() => (selectedId.value ? mail.find(selectedId.value) : undefined))

function openMail(m: Mail) {
  composing.value = false
  selectedId.value = m.id
  mail.markRead(m.id)
}

function chooseFolder(f: MailFolder) {
  folder.value = f
  selectedId.value = null
}

function compose(prefill?: Partial<typeof draft.value>) {
  draft.value = { to: '', subject: '', body: '', ...prefill }
  composing.value = true
}

function reply(m: Mail) {
  const quoted = m.body.split('\n').map((l) => '> ' + l).join('\n')
  compose({ to: m.fromEmail, subject: m.subject.startsWith('RE:') ? m.subject : `RE: ${m.subject}`, body: `\n\n${quoted}` })
}

function forward(m: Mail) {
  compose({ subject: `TR: ${m.subject}`, body: `\n\n---- Message transféré ----\nDe : ${m.fromName} <${m.fromEmail}>\nObjet : ${m.subject}\n\n${m.body}` })
}

function send() {
  if (!draft.value.to.trim()) return
  mail.send(draft.value.to.trim(), draft.value.subject.trim(), draft.value.body)
  composing.value = false
}

function move(m: Mail, f: MailFolder) {
  mail.moveTo(m.id, f)
  selectedId.value = null
}

const preview = (body: string) => body.replace(/\s+/g, ' ').slice(0, 90)
const count = (f: MailFolder) => (f === 'inbox' ? mail.unread : 0)
</script>

<template>
  <div class="mailview">
    <aside class="folders">
      <button class="new" @click="compose()"><Icon name="draft" :size="16" />Nouveau message</button>
      <div class="fhead">Dossiers</div>
      <button v-for="f in FOLDERS" :key="f.id" class="folder" :class="{ on: folder === f.id }" @click="chooseFolder(f.id)">
        <Icon :name="f.icon" :size="15" />
        <span class="fl">{{ f.label }}</span>
        <b v-if="count(f.id)">{{ count(f.id) }}</b>
      </button>
    </aside>

    <section class="list">
      <div class="lhead">{{ FOLDERS.find((f) => f.id === folder)!.label }}</div>
      <div v-if="!list.length" class="empty">Aucun élément.</div>
      <div
        v-for="m in list"
        :key="m.id"
        class="item"
        :class="{ unread: !m.read, sel: m.id === selectedId }"
        @click="openMail(m)"
      >
        <Avatar :name="folder === 'sent' ? m.to : m.fromName" :color="m.fromColor" :size="32" />
        <div class="meta">
          <div class="row1">
            <span class="from">{{ folder === 'sent' ? 'À : ' + m.to : m.fromName }}</span>
            <span class="time">{{ mailTime(m.at) }}</span>
          </div>
          <div class="subj"><span v-if="m.important" class="imp">!</span>{{ m.subject }}</div>
          <div class="prev">{{ preview(m.body) }}</div>
        </div>
        <span v-if="m.flagged" class="flag" title="Indicateur">⚑</span>
      </div>
    </section>

    <section class="reading">
      <form v-if="composing" class="compose" @submit.prevent="send">
        <div class="cbar">
          <button class="send" type="submit"><Icon name="send" :size="14" />Envoyer</button>
          <button type="button" class="ghost" @click="composing = false">Abandonner</button>
        </div>
        <label class="field"><span>À</span><input v-model="draft.to" placeholder="prenom.nom@techcorp.local" /></label>
        <label class="field"><span>Objet</span><input v-model="draft.subject" placeholder="Ajouter un objet" /></label>
        <textarea v-model="draft.body" placeholder="Rédigez votre message…" />
      </form>

      <article v-else-if="selected" class="msg">
        <div class="actions">
          <button @click="reply(selected)">↩ Répondre</button>
          <button @click="forward(selected)">↪ Transférer</button>
          <button @click="mail.toggleFlag(selected.id)">⚑ {{ selected.flagged ? 'Retirer l’indicateur' : 'Indicateur' }}</button>
          <button @click="mail.markRead(selected.id, false); selectedId = null">Marquer comme non lu</button>
          <button v-if="selected.folder !== 'junk'" @click="move(selected, 'junk')">Courrier indésirable</button>
          <button @click="move(selected, 'trash')"><Icon name="trash" :size="13" />Supprimer</button>
        </div>
        <h2>{{ selected.subject }}</h2>
        <div class="sender">
          <Avatar :name="selected.fromName" :color="selected.fromColor" :size="40" />
          <div>
            <div><b>{{ selected.fromName }}</b> &lt;{{ selected.fromEmail }}&gt;</div>
            <div class="to">À : {{ selected.to }}</div>
          </div>
          <span class="when">{{ mailTime(selected.at, true) }}</span>
        </div>
        <div class="body">{{ selected.body }}</div>
        <RequestReply v-if="selected.requestKey" :key="selected.requestKey" :request-key="selected.requestKey" />
        <CampaignReply :key="`camp-${selected.id}`" :subject="selected.subject" />
      </article>

      <div v-else class="noselect">
        <Icon name="mail" :size="48" />
        <p>Sélectionnez un élément à lire</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.mailview {
  flex: 1;
  display: flex;
  min-width: 0;
}
.folders {
  width: 220px;
  background: #fafafa;
  border-right: 1px solid #e0e0e0;
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: none;
}
.new {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #0f6cbd;
  color: #fff;
  border: none;
  border-radius: 4px;
  padding: 8px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  margin-bottom: 10px;
}
.new:hover {
  background: #115ea3;
}
.fhead {
  font-weight: 600;
  padding: 6px 8px;
  color: #424242;
}
.folder {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border: none;
  background: none;
  border-radius: 4px;
  font: inherit;
  color: #242424;
  cursor: pointer;
  text-align: left;
}
.folder:hover {
  background: #f0f0f0;
}
.folder.on {
  background: #e1ebf7;
  font-weight: 600;
}
.fl {
  flex: 1;
}
.folder b {
  color: #0f6cbd;
}
.list {
  width: 340px;
  background: #fff;
  border-right: 1px solid #e0e0e0;
  overflow: auto;
  flex: none;
}
.lhead {
  padding: 12px 14px;
  font-size: 1rem;
  font-weight: 600;
  border-bottom: 1px solid #f0f0f0;
}
.empty {
  padding: 20px;
  color: #707070;
}
.item {
  display: flex;
  gap: 10px;
  padding: 10px 12px 10px 10px;
  border-bottom: 1px solid #f0f0f0;
  border-left: 3px solid transparent;
  cursor: pointer;
  position: relative;
}
.item:hover {
  background: #f5f5f5;
}
.item.sel {
  background: #e1ebf7;
}
.item.unread {
  border-left-color: #0f6cbd;
}
.item.unread .from,
.item.unread .subj {
  font-weight: 700;
}
.item.unread .subj {
  color: #0f6cbd;
}
.meta {
  flex: 1;
  min-width: 0;
}
.row1 {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.from {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.time {
  color: #616161;
  font-size: 0.72rem;
  white-space: nowrap;
}
.subj,
.prev {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.prev {
  color: #616161;
  font-size: 0.76rem;
}
.imp {
  color: #c50f1f;
  font-weight: 800;
  margin-right: 5px;
}
.flag {
  position: absolute;
  right: 10px;
  bottom: 8px;
  color: #c50f1f;
}
.reading {
  flex: 1;
  min-width: 0;
  background: #fff;
  overflow: auto;
}
.noselect {
  height: 100%;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  color: #9e9e9e;
}
.msg {
  padding: 14px 22px 30px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f0f0f0;
}
.actions button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: none;
  font: inherit;
  padding: 5px 8px;
  border-radius: 4px;
  cursor: pointer;
  color: #242424;
}
.actions button:hover {
  background: #f0f0f0;
}
h2 {
  font-size: 1.15rem;
  font-weight: 600;
  margin-bottom: 14px;
}
.sender {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}
.to {
  color: #616161;
  font-size: 0.76rem;
}
.when {
  margin-left: auto;
  color: #616161;
  font-size: 0.76rem;
}
.body {
  white-space: pre-wrap;
  line-height: 1.55;
  font-size: 0.86rem;
}
.compose {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 12px 18px;
  gap: 4px;
}
.cbar {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}
.send {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #0f6cbd;
  color: #fff;
  border: none;
  border-radius: 4px;
  padding: 7px 14px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.ghost {
  background: none;
  border: 1px solid #d1d1d1;
  border-radius: 4px;
  padding: 7px 12px;
  font: inherit;
  cursor: pointer;
}
.field {
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid #e0e0e0;
  padding: 6px 0;
}
.field span {
  width: 50px;
  color: #616161;
}
.field input {
  flex: 1;
  border: none;
  outline: none;
  font: inherit;
}
.compose textarea {
  flex: 1;
  border: none;
  outline: none;
  resize: none;
  font: inherit;
  font-size: 0.86rem;
  line-height: 1.5;
  padding-top: 12px;
}
</style>
