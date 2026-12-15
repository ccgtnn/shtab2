import {positions} from '../scene/layout.ts'
import {extent} from '../scene/creature/geometry.ts'
import {faces,type Settings} from './settings.ts'

export type Overrides=Record<number,Partial<Settings>>
const portraits=Object.keys(faces) as Settings['face'][]
const samples=[[0,1,0],[2,6,2],[12,10,0],[7,8,11],[100,125,103],[9,21,5],[3,4,0]]

export function field(w:number,h:number,n:number,settings:Settings,edits:Overrides){
  return ([1,0] as const).flatMap(side=>
    positions(w,h,n,side,n===7).map(({x,y,r},i)=>{
      const id=side*7+i
      const index=(i+side*3)%7
      const [attack,hp,armor]=samples[index]
      const baseHP=hp+(index%3)-1
      const s:Settings={...settings,face:portraits[index],attack,hp,armor,baseHP:Math.max(1,baseHP),
        maxHP:Math.max(hp,baseHP),...edits[id],side:side?'enemy':'ally'}
      // Keep every badge inside its arena slot even for extreme manual offsets.
      const scale=r*Math.min(s.size/16000,.99/extent(s))
      return {id,x,y,r,scale,s}
    }))
}
