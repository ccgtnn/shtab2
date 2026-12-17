import {auraPaint} from '../scene/creature/aura.ts'
import {profileData} from '../creatures/rarityEffects.ts'
import {storageKey} from '../creatures/settings.ts'
import type {Circle,Point} from '../scene/aim.ts'
import type {Board} from './layout.ts'
import type {Art} from './assets.ts'

function desktop(){
  try{return profileData(localStorage.getItem(storageKey('desktop')),'desktop')}
  catch{return profileData(null,'desktop')}
}

// Reuse only the aura settings. Bounds always follow the live arena portrait.
export function auraUnderlay(b:Board,art:Art){
  let profile:ReturnType<typeof desktop>|undefined
  const unit=art.style.unit
  const paints=new Map<number,{taunt:boolean,paint:ReturnType<typeof auraPaint>}>()
  return (c:CanvasRenderingContext2D,id:number,t:number,p:Circle,pose:Point|undefined,legend:boolean,taunt:boolean)=>{
    c.save()
    c.translate(pose?.x??p.x,pose?.y??p.y)
    c.scale(p.r/173,p.r/173)
    let cached=paints.get(id)
    if(!cached||cached.taunt!==taunt){
      if(!b.phone)profile??=desktop()
      const base=profile?.settings??unit
      const overrides=(profile?.byRarity??art.style.byRarity)[legend?'legend':'normal'].aura
      const {auraStyle,auraSpread,auraEdge,auraSpeed,auraColor,auraPower}={...base,...overrides}
      const paint=auraPaint(c,{...unit,legend,taunt:taunt?'active':'none',
        auraStyle,auraSpread,auraEdge,auraSpeed,auraColor,auraPower},320)
      cached={taunt,paint}
      paints.set(id,cached)
    }
    cached.paint(t,id)
    c.restore()
  }
}
