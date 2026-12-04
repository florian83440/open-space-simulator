// Ce que pilote la face avant + console du switch (SwitchPanel) : soit le switch d'atelier des bons
// d'intervention (SW-ETAGE-01, store `network`), soit le switch de production de l'open space
// (SW-OPEN-01, store `incident`, partagé : ses commandes passent par le serveur en partie en ligne).

import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { newSession, prompt as cliPrompt, type CliSession } from '@/logic/network/cli'
import { FLOOR_SWITCH } from '@/logic/network/floor'
import { UPLINK, type SwitchState } from '@/logic/network/switch'
import { useIncidentStore } from '@/stores/incident'
import { useNetworkStore } from '@/stores/network'

export interface SwitchTarget {
  sw: ComputedRef<SwitchState>
  term: Ref<string[]> | ComputedRef<string[]>
  promptText: ComputedRef<string>
  holding: Ref<number | null> | ComputedRef<number | null>
  run(line: string): void | Promise<void>
  clickPatch(pp: number): void | Promise<void>
  clickPort(n: number): void | Promise<void>
}

export function trainingTarget(): SwitchTarget {
  const net = useNetworkStore()
  return {
    sw: computed(() => net.sw),
    term: computed(() => net.term),
    promptText: computed(() => net.promptText),
    holding: computed(() => net.holding),
    run: (l) => net.run(l),
    clickPatch: (pp) => net.clickPatch(pp),
    clickPort: (n) => net.clickPort(n, n === UPLINK),
  }
}

// Console de production : la session (mode, interfaces) et l'écran restent propres au joueur.
let prod: SwitchTarget | null = null

export function productionTarget(): SwitchTarget {
  if (prod) return prod
  const inc = useIncidentStore()
  const session = ref<CliSession>(newSession())
  const term = ref<string[]>([`${FLOOR_SWITCH} — console série 9600 bauds (PRODUCTION : open space)`, 'Tape « ? » pour la liste des commandes.', ''])
  const holding = ref<number | null>(null)
  const sw = computed(() => inc.sw)
  const push = (...l: string[]) => {
    term.value.push(...l)
    if (term.value.length > 400) term.value.splice(0, term.value.length - 400)
  }
  async function patch(pp: number, port: number | null) {
    try {
      await inc.patch(pp, port)
    } catch (e) {
      push(`% ${(e as Error).message}`)
    }
  }
  prod = {
    sw,
    term,
    holding,
    promptText: computed(() => cliPrompt(sw.value, session.value)),
    async run(line) {
      push(`${cliPrompt(sw.value, session.value)} ${line}`)
      try {
        const r = await inc.cli(line, session.value)
        session.value = r.session
        push(...r.lines)
      } catch (e) {
        push(`% ${(e as Error).message}`)
      }
    },
    async clickPatch(pp) {
      if (sw.value.patch[pp]) {
        holding.value = null
        await patch(pp, null)
      } else holding.value = holding.value === pp ? null : pp
    },
    async clickPort(n) {
      if (n === UPLINK) return
      const from = Object.entries(sw.value.patch).find(([, p]) => p === n)
      if (from) return patch(Number(from[0]), null)
      if (holding.value == null) return
      const pp = holding.value
      holding.value = null
      await patch(pp, n)
    },
  }
  return prod
}
