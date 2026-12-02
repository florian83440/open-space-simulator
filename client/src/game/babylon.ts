// Point d'entrée unique vers Babylon.js : imports ciblés pour que le bundle ne contienne que ce
// qu'on utilise (importer '@babylonjs/core' en entier pèse ~7 Mo).
import '@babylonjs/core/Collisions/collisionCoordinator' // effet de bord : moveWithCollisions, collisions caméra

export { Engine } from '@babylonjs/core/Engines/engine'
export { Scene } from '@babylonjs/core/scene'
export { Vector3 } from '@babylonjs/core/Maths/math.vector'
export { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
export { Axis } from '@babylonjs/core/Maths/math.axis'
export { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
export { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
export { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
export { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
export { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
export { TransformNode } from '@babylonjs/core/Meshes/transformNode'
export { Mesh } from '@babylonjs/core/Meshes/mesh'
export { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
