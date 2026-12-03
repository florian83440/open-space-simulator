// Contexte Web Audio partagé : créé à la première interaction (exigence des navigateurs), avec deux
// bus — effets (notifications, alertes) et ambiance — reliés à un volume général.

export interface AudioBus {
  ctx: AudioContext
  master: GainNode
  sfx: GainNode
  ambience: GainNode
}

let bus: AudioBus | null = null
const pending: ((b: AudioBus) => void)[] = []
let levels = { master: 0.8, sfx: 0.8, ambience: 0.5, muted: false }

function create(): AudioBus | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  const ctx = new Ctor()
  const master = ctx.createGain()
  // Compresseur doux : plusieurs sons simultanés ne saturent pas.
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 4
  master.connect(comp).connect(ctx.destination)
  const sfx = ctx.createGain()
  const ambience = ctx.createGain()
  sfx.connect(master)
  ambience.connect(master)
  bus = { ctx, master, sfx, ambience }
  apply()
  return bus
}

function apply() {
  if (!bus) return
  const t = bus.ctx.currentTime
  bus.master.gain.setTargetAtTime(levels.muted ? 0 : levels.master, t, 0.05)
  bus.sfx.gain.setTargetAtTime(levels.sfx, t, 0.05)
  bus.ambience.gain.setTargetAtTime(levels.ambience, t, 0.3)
}

/** Règle les volumes (0 à 1) et la coupure du son. */
export function setLevels(l: Partial<typeof levels>) {
  levels = { ...levels, ...l }
  apply()
}

/** Le bus audio s'il est prêt (après une interaction de l'utilisateur), sinon null. */
export function getBus(): AudioBus | null {
  return bus && bus.ctx.state === 'running' ? bus : null
}

/** Appelle `fn` dès que l'audio est disponible (tout de suite s'il l'est déjà). */
export function whenAudio(fn: (b: AudioBus) => void) {
  const b = getBus()
  if (b) fn(b)
  else pending.push(fn)
}

/** Débloque l'audio au premier clic ou à la première touche. */
export function installAudioUnlock(): () => void {
  const unlock = () => {
    const b = bus ?? create()
    if (!b) return
    void b.ctx.resume().then(() => {
      while (pending.length) pending.shift()!(b)
    })
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  return () => {
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
}
