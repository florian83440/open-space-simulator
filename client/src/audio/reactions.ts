import { watch } from 'vue'
import { useAttackStore } from '@/stores/attack'
import { useGameStore } from '@/stores/game'
import { usePipelinesStore } from '@/stores/pipelines'
import { useProjectStore } from '@/stores/project'
import { sfx, type Sfx } from './sfx'

// Les sons suivent l'état du jeu : chaque son correspond à un événement du projet.

/** Branche les sons sur les stores (à appeler une fois, dans App.vue). */
export function startSoundReactions() {
  const game = useGameStore()
  const project = useProjectStore()
  const pipes = usePipelinesStore()
  const attack = useAttackStore()

  // Un son important (alarme, réussite) masque les petites notifications qui l'accompagnent.
  let quietUntil = 0
  const big = (s: Sfx, ms = 2500) => {
    sfx(s)
    quietUntil = performance.now() + ms
  }
  const small = (s: Sfx) => {
    if (performance.now() >= quietUntil) sfx(s)
  }

  watch(
    () => game.toasts.at(-1)?.id,
    (id, prev) => {
      if (id === undefined || id === prev) return
      const t = game.toasts.at(-1)!
      small(t.icon === 'mail' ? 'mail' : 'notify')
    },
  )

  // Avancement des lots : livraison (réussite) ou anomalie en production (alarme).
  watch(
    () => ({ ...project.stages }),
    (now, before) => {
      const changed = Object.keys(now).filter((id) => now[id] !== before[id])
      if (changed.some((id) => now[id] === 'incident')) big('alarm', 4000)
      else if (changed.some((id) => now[id] === 'livre')) big('success')
    },
  )

  // Alerte critique du SIEM : alarme pour l'analyste cybersécurité.
  watch(
    () => attack.current?.alerted && attack.current.id,
    (id, prev) => {
      if (id && id !== prev && game.roleId === 'cyber') big('alarm', 4000)
    },
  )

  // Points gagnés par l'équipe (hors revenus continus, trop fréquents).
  watch(
    () => project.feed[0],
    (item, prev) => {
      if (item && item !== prev && item.pts > 0) small('points')
    },
  )

  // Nouveau pipeline en échec.
  const failed = new Set<number>()
  watch(
    () => pipes.pipelines.filter((p) => p.startedAt >= 0 && pipes.status(p) === 'echec').map((p) => p.id),
    (ids) => {
      const fresh = ids.filter((id) => !failed.has(id))
      fresh.forEach((id) => failed.add(id))
      if (fresh.length) big('error', 1500)
    },
  )
}
