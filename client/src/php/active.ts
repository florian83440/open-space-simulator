// Exécuteur PHP utilisé par le jeu : le Worker WebAssembly du navigateur par défaut ; les tests
// Vitest le remplacent par le build Node (et le serveur V4 par son conteneur).

import type { PhpRunner } from './harness'
import { browserPhp } from './runner'

let current: PhpRunner = browserPhp

export const getPhp = (): PhpRunner => current

export function setPhpRunner(r: PhpRunner) {
  current = r
}
