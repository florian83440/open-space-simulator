#!/usr/bin/env bash
# Lance le jeu en local : serveur de partie (port 2567) + client Vite (port 5173, ouvert au réseau de la salle).
# Usage : ./dev.sh            (mot de passe enseignant : "prof" par défaut)
#         OSS_PROF_PASSWORD=secret ./dev.sh
# Ctrl+C arrête les deux.
set -euo pipefail
cd "$(dirname "$0")"

export OSS_PROF_PASSWORD="${OSS_PROF_PASSWORD:-prof}"
PORT=2567   # Vite relaie /ws vers ce port (client/vite.config.ts)

# Dépendances au premier lancement.
[ -d server/node_modules ] || (cd server && npm install)
[ -d client/node_modules ] || (cd client && npm install)

pids=()
cleanup() {
  trap - INT TERM EXIT
  echo
  echo "Arrêt du serveur et du client…"
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

(cd server && npm run dev) &
pids+=($!)

(cd client && npx vite) &
pids+=($!)

echo "──────────────────────────────────────────────"
echo " Serveur de partie : ws://localhost:$PORT/ws"
echo " Jeu               : http://localhost:5173   (solo : http://localhost:5173/?solo)"
echo " Espace enseignant : mot de passe « $OSS_PROF_PASSWORD »"
echo " Ctrl+C pour tout arrêter"
echo "──────────────────────────────────────────────"

# S'arrête dès que l'un des deux s'arrête.
wait -n
