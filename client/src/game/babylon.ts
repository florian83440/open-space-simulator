// Point d'entrée unique vers Babylon.js : imports ciblés pour que le bundle ne contienne que ce
// qu'on utilise (importer '@babylonjs/core' en entier pèse ~7 Mo).
import '@babylonjs/core/Collisions/collisionCoordinator' // effet de bord : moveWithCollisions
import '@babylonjs/core/Culling/ray' // effet de bord : scene.pickWithRay (viser un poste)
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent' // effet de bord : ombres

export { Engine } from '@babylonjs/core/Engines/engine'
export { Scene } from '@babylonjs/core/scene'
export { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
export { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
export { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
export { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
export { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
export { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
export { Material } from '@babylonjs/core/Materials/material'
export { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
export { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
export { Texture } from '@babylonjs/core/Materials/Textures/texture'
export { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
export { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
export { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
export { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
export { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
export { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
export { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
export { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder'
export { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder'
export { TransformNode } from '@babylonjs/core/Meshes/transformNode'
export { Mesh } from '@babylonjs/core/Meshes/mesh'
export { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
export { Matrix } from '@babylonjs/core/Maths/math.vector'
export type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
export { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
export type { Camera } from '@babylonjs/core/Cameras/camera'
