// Mode réseau du client. En solo (par défaut), toute la logique tourne dans le navigateur. En partie
// en ligne, le client est une RÉPLIQUE : le serveur exécute les actions partagées et lui envoie
// l'état ; les automatismes des stores partagés (revenus, CI, fermeture des anomalies…) ne
// tournent alors que sur le serveur, sinon ils compteraient deux fois.

let replica = false

export const isReplica = () => replica

export function setReplica(v: boolean) {
  replica = v
}
