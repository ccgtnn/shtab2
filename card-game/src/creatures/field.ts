import {appearance,type Styles} from './rarityEffects.ts'
import {positions} from '../scene/layout.ts'
import {extent} from '../scene/creature/geometry.ts'
import {faces,type Settings} from './settings.ts'

export type Overrides=Record<number,Partial<Settings>>
const portraits=Object.keys(faces) as Settings['face'][]
const samples=[[0,1,0],[2,6,2],[12,10,0],[7,8,11],[100,125,103],[9,21,5],[3,4,0]]

export function slotSettings(id:number,settings:Settings,edits:Overrides,count=3,styles?:Styles):Settings{
  const side=id>=7?1:0,i=id%7
  const index=(i+side*3)%7
  const [attack,hp,armor]=samples[index]
  const baseHP=hp+(index%3)-1
  const base=appearance({...settings,legend:edits[id]?.legend??settings.legend},styles)
  return {...base,aura:settings.aura&&id===Math.floor(count/2),face:portraits[index],attack,hp,armor,baseHP:Math.max(1,baseHP),
    maxHP:Math.max(hp,baseHP),...edits[id],side:side?'enemy':'ally'}
}

export function field(w:number,h:number,n:number,settings:Settings,edits:Overrides,styles?:Styles){
  return ([1,0] as const).flatMap(side=>
    positions(w,h,n,side,n===7).map(({x,y,r},i)=>{
      const id=side*7+i
      const s=slotSettings(id,settings,edits,n,styles)
      // Keep every badge inside its arena slot even for extreme manual offsets.
      const scale=r*Math.min(s.size/16000,.99/extent(s))
      return {id,x,y,r,scale,s}
    }))
}

// Demo values replace the profile in field(). All other keys inherit it directly.
export function applyToAll(edits:Overrides,key:keyof Settings,s:Settings){
  if(['face','attack','hp','armor','baseHP','maxHP'].includes(key)){
    for(let i=0;i<14;i++)Object.assign(edits[i]??={},{[key]:s[key]})
    return
  }
  for(const edit of Object.values(edits))delete edit[key]
}

export {mixRarities} from './settings.ts'
