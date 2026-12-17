import {prepare,routeDefaults} from '../animation/route.ts'
import {poisonEnabled,poisonTimeline} from '../animation/poison.ts'
import {motion} from '../animation/motion.ts'
import {presets,timing} from '../animation/presets.ts'
import {deathDefaults,clamp} from '../animation/death.ts'
import type {Cue} from '../animation/abilityCue.ts'
import {extent} from '../scene/creature/geometry.ts'
import type {Settings} from './settings.ts'
import {closeGap} from './formation.ts'
import type {field} from './field.ts'
import {reflowStart} from './combat.ts'

type Slot=ReturnType<typeof field>[number]
type Token={x:number,y:number,scale:number,s:Settings,id?:number}
type Pair=ReturnType<typeof pair>
export type PoisonRole={pair:Pair,source:boolean}

// Separate visual fixtures, never written to either profile. The target has no
// defences or other triggers so this demo does not decide their interactions.
function unprotected(s:Settings):Settings{
  return {...s,state:'normal',poison:false,lifesteal:false,rebirth:false,rattle:false,aura:false,
    divine:false,barrier:false,cloak:false,freeze:false,bleed:false,taunt:'none',silence:'off',
    armor:0,hp:Math.max(1,s.hp)}
}

function pair(a:Token,b:Token,cue:Cue,w:number,h:number,arenaHeight:number,row?:Slot[]){
  const circle=(p:Token)=>({x:p.x,y:p.y,r:Math.max(1,p.scale*136)})
  const from=circle(a),to=circle(b)
  const params=presets.medium
  const hit={params,times:timing(params),from:a.id??0,to:b.id??7,counter:0,elapsed:0,material:'flesh' as const}
  const shift=row&&b.id!==undefined?closeGap(row,b.id,w,h,arenaHeight):undefined
  const route=prepare(from,to,{...routeDefaults,mode:'straight'},undefined,{width:w,height:h})
  function sample(now:number){
    const frame=poisonTimeline((now-cue.start)*1000,a.s.poisonSpeed,cue.loop)
    hit.elapsed=frame.attack
    const pose=motion(from,to,hit,route)
    return {...frame,pose,death:frame.deathAge<0?-1:clamp(frame.deathAge/deathDefaults.duration)}
  }
  return {attacker:a.s,target:b.s,frame:sample(cue.start),advance(now:number){
    this.frame=sample(now)
    return shift?.(this.frame.deathAge+reflowStart-deathDefaults.duration)
  }}
}

export function poisonPairs(items:Token[],cue:Cue,w:number,h:number,game:boolean,row?:Slot[],selected?:number,arenaHeight=h){
  const pairs:Pair[]=[]
  const roles=new Map<Token,PoisonRole>()
  for(const item of [...items]){
    if((row&&(selected===undefined||item.id!==selected))||!poisonEnabled(item.s))continue
    const source=item.s
    const other=selected===undefined?undefined:row?.find(p=>p.id===(selected+7)%14)
    if(row&&!other)continue
    const target=unprotected(other?.s??{...source,side:source.side==='ally'?'enemy':'ally',
      face:source.face==='08'?'12':'08',attack:2,baseHP:9,maxHP:9,hp:9,legend:false})
    const a={...item,s:{...source,state:'normal' as const}}
    const b:Token=other?{...other,s:target}:{x:a.x,y:0,scale:0,s:target}
    if(!row){
      const bottom=h-(items.length>1?26:4)
      const radius=Math.max(1,Math.min(w/items.length*.44,bottom*.205))
      const scale=radius/Math.max(180,extent(a.s),extent(target))
      a.scale=b.scale=game?Math.min(item.scale,scale):scale
      b.y=bottom*.255
      a.y=bottom*.727
    }
    const link=pair(a,b,cue,w,h,arenaHeight,row)
    pairs.push(link)
    roles.set(item,{pair:link,source:true})
    Object.assign(item,{x:a.x,y:a.y,scale:a.scale,s:a.s})
    if(other){
      other.s=target
      roles.set(other,{pair:link,source:false})
    }else{
      roles.set(b,{pair:link,source:false})
    }
  }
  for(const token of roles.keys())if(!items.includes(token))items.unshift(token)
  return {roles,pairs}
}
