import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ISSUE_SEED, type Issue, type IssueStatus } from '@/data/apps/jira'
import type { RoleId } from '@/data/roles'
import { concerns, type TeamId } from '@/data/teams'

let seq = 70

/**
 * Projet Jira TechShop (partagé ; passera par le serveur en V4/V5). Un seul backlog produit ; chaque
 * équipe a son sprint (tickets marqués `team`), les tickets sans équipe sont ceux du pôle transverse.
 */
export const useJiraStore = defineStore('jira', () => {
  const issues = ref<Issue[]>(ISSUE_SEED.map((i) => ({ ...i, labels: [...i.labels] })))

  const sprintIssues = computed(() => issues.value.filter((i) => i.sprint).sort((a, b) => a.rank - b.rank))
  const backlogIssues = computed(() => issues.value.filter((i) => !i.sprint).sort((a, b) => a.rank - b.rank))

  function find(key: string) {
    return issues.value.find((i) => i.key === key)
  }

  function setStatus(key: string, status: IssueStatus) {
    const i = find(key)
    if (i) i.status = status
  }

  function update(key: string, patch: Partial<Issue>) {
    const i = find(key)
    if (i) Object.assign(i, patch)
  }

  /** Déplace un ticket d'un cran dans sa liste (sprint ou backlog). */
  function move(key: string, dir: -1 | 1) {
    const i = find(key)
    if (!i) return
    const list = i.sprint ? sprintIssues.value : backlogIssues.value
    const idx = list.indexOf(i)
    const other = list[idx + dir]
    if (!other) return
    ;[i.rank, other.rank] = [other.rank, i.rank]
  }

  function create(data: Pick<Issue, 'type' | 'summary' | 'description' | 'priority' | 'reporter'> & { team?: TeamId }) {
    const rank = Math.max(0, ...issues.value.map((i) => i.rank)) + 1
    const issue: Issue = {
      ...data, key: `TS-${++seq}`, status: 'todo', assignee: null, points: null, epic: null, sprint: false, rank, labels: [],
    }
    issues.value.push(issue)
    return issue
  }

  /** Ajoute un ticket dont la clé est imposée (lots du projet) ; le met à jour s'il existe déjà. */
  function add(issue: Omit<Issue, 'rank'>) {
    const existing = find(issue.key)
    if (existing) return Object.assign(existing, issue)
    const rank = Math.max(0, ...issues.value.map((i) => i.rank)) + 1
    issues.value.push({ ...issue, rank })
    return find(issue.key)!
  }

  /** Sprint vu par une équipe : ses tickets et ceux du pôle transverse. */
  const sprintOf = (team: TeamId) => sprintIssues.value.filter((i) => !i.team || i.team === team)

  /** Sprint vu par un joueur : celui de son équipe, ou les deux au pôle transverse. */
  const sprintSeenBy = (role: RoleId, team: TeamId) => sprintIssues.value.filter((i) => concerns(role, team, i.team))

  return { issues, sprintIssues, backlogIssues, sprintOf, sprintSeenBy, find, setStatus, update, move, create, add }
})
