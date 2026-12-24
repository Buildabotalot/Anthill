import type * as T from 'three'
import { birdbath } from './birdbath.ts'
import { compost } from './compost.ts'
import { garden } from './garden.ts'
import { picnic } from './picnic.ts'
import { sandbox } from './sandbox.ts'
import { woodpile } from './woodpile.ts'

export function dress(scene:T.Object3D){
  for(const hill of [garden,compost,picnic,woodpile,birdbath,sandbox])hill(scene)
}
