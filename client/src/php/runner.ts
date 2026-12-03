// PhpRunner du navigateur : PHP 8.3 en WebAssembly dans un Worker, chargé à la première
// utilisation (le binaire n'est téléchargé que par les postes qui exécutent du PHP).
// Les exécutions passent une par une ; au-delà du délai, le Worker est détruit puis recréé.

import type { Files, PhpRunner, PhpRunResult } from './harness'
import type { PhpRequest, PhpResponse } from './worker'

const TIMEOUT_MS = 4000
/** Le premier appel télécharge et compile le runtime : on lui laisse plus de temps. */
const FIRST_TIMEOUT_MS = 60000

let worker: Worker | null = null
let warm = false
let seq = 0
let queue: Promise<unknown> = Promise.resolve()

function getWorker() {
  return (worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }))
}

function exec(files: Files, code: string): Promise<PhpRunResult> {
  const w = getWorker()
  const id = ++seq
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      w.terminate()
      worker = null
      warm = false
      resolve({ stdout: '', stderr: '', exitCode: 255, timeout: true })
    }, warm ? TIMEOUT_MS : FIRST_TIMEOUT_MS)
    const onMessage = (e: MessageEvent<PhpResponse>) => {
      if (e.data.id !== id) return
      clearTimeout(timer)
      w.removeEventListener('message', onMessage)
      warm = true
      resolve({ stdout: e.data.stdout, stderr: e.data.stderr, exitCode: e.data.exitCode })
    }
    w.addEventListener('message', onMessage)
    w.postMessage({ id, files: { ...files }, code } satisfies PhpRequest)
  })
}

export const browserPhp: PhpRunner = {
  run(files, code) {
    const next = queue.then(() => exec(files, code))
    queue = next.catch(() => undefined)
    return next
  },
}

/** Précharge le runtime (à l'ouverture d'un outil qui exécute du PHP). */
export function warmUpPhp() {
  if (!warm) void browserPhp.run({}, '<?php echo 1;')
}
