// Astuces d'une fenêtre du poste : à quoi sert l'outil pour ce rôle, ce qui l'y attend maintenant,
// comment s'y prendre et à qui demander. Comme le guide F1 : la FORME, jamais la réponse.

import { APP_ASK, type AskWho } from '@/data/appTips'
import { ROLE_GUIDES, TOOL_BASICS } from '@/data/guides'
import type { RoleId } from '@/data/roles'
import type { PcAppId } from '@/data/workstation'
import { PROJECT_HELP } from './guide'

export interface AppTipsInput {
  role: RoleId
  app: PcAppId
  /** Travail du projet qui attend le rôle (dans l'ordre), avec l'outil où il se fait. */
  todo: readonly { text: string; app: PcAppId; appName: string }[]
}

export interface AppTips {
  /** À quoi sert l'outil pour ce métier. */
  usage: string
  /** Ce qui attend le joueur, ici ou ailleurs (null : rien de connu). */
  maintenant: { text: string; ici: boolean; aide?: string } | null
  /** Comment s'y prendre (fiche de l'outil + précisions du métier). */
  etapes: string[]
  /** À qui demander, et dans quel cas. */
  demander: AskWho[]
}

export function appTips({ role, app, todo }: AppTipsInput): AppTips {
  const base = TOOL_BASICS[app]
  const own = ROLE_GUIDES[role].outils[app]
  const ici = todo.find((t) => t.app === app)
  const ailleurs = todo[0]
  const maintenant = ici
    ? { text: ici.text, ici: true, aide: PROJECT_HELP[role] }
    : ailleurs
      ? { text: `${ailleurs.text} : ça se passe dans ${ailleurs.appName}.`, ici: false }
      : null
  const demander = APP_ASK[app].filter((a) => a.avec !== role && (!a.pour || a.pour.includes(role)))
  return {
    usage: own ? `${base.usage} ${own.usage}` : base.usage,
    maintenant,
    etapes: [...base.steps, ...(own?.steps ?? [])],
    demander,
  }
}
