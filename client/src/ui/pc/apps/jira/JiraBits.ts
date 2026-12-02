import { h, type FunctionalComponent } from 'vue'
import { EPICS, ISSUE_TYPES, PRIORITIES, STATUSES, type IssuePriority, type IssueStatus, type IssueType } from '@/data/apps/jira'

/** Petite icône carrée du type de ticket (story verte, bug rouge…). */
export const TypeIcon: FunctionalComponent<{ type: IssueType }> = ({ type }) => {
  const t = ISSUE_TYPES.find((x) => x.id === type)!
  const glyph = { story: '▮', bug: '●', task: '✓', epic: '⚡' }[type]
  return h('span', { class: 'jira-type', title: t.label, style: { background: t.color } }, glyph)
}

/** Chevrons de priorité. */
export const PriorityIcon: FunctionalComponent<{ priority: IssuePriority }> = ({ priority }) => {
  const p = PRIORITIES.find((x) => x.id === priority)!
  const glyph = { highest: '⇈', high: '↑', medium: '=', low: '↓' }[priority]
  return h('span', { class: 'jira-prio', title: `Priorité : ${p.label}`, style: { color: p.color } }, glyph)
}

export const statusLabel = (s: IssueStatus) => STATUSES.find((x) => x.id === s)!.label

export function epicOf(key: string | null) {
  return EPICS.find((e) => e.key === key) ?? null
}
