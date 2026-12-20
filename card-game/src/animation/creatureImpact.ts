import {scenario,type Frame,type Style} from './reaction.ts'
import type {Damage} from '../domain/creatureStates.ts'
import type {ReactionFx} from '../domain/creatureFx.ts'

type Look=ReactionFx&{hitStyle:Style,reactionSpeed:number}
export function impactFrame(loss:Damage,hp:number,look:Look):Frame|undefined{
  if(loss.block||hp<=0||!(loss.hp||loss.armor))return
  const plan=scenario({reaction:'damage',hp:hp+loss.hp,maxHP:hp+loss.hp,armor:loss.left+loss.armor,
    amount:loss.hp+loss.armor,attack:0,hitStyle:look.hitStyle,reactionSpeed:look.reactionSpeed})
  return {...plan,hideAmount:true,reactionShake:look.reactionShake,reactionPower:look.reactionPower,age:0,running:true,contact:false,stats:plan.after}
}

// Keep the visual tail on the scene clock after the arena retires the hit.
export function impactFrames(base:Look){
  const active=new Map<number,{loss:Damage,frame:Frame,start:number,speed:number,owner:object}>()
  return (id:number,owner:object,fx:ReactionFx|undefined,hp:number,now:number,loss?:Damage,age=-1)=>{
    if(!fx||fx.enabled===false||hp<=0){
      active.delete(id)
      return
    }
    let entry=active.get(id)
    if(entry&&entry.owner!==owner){active.delete(id);entry=undefined}
    if(loss&&age>=0&&entry?.loss!==loss){
      const look={...base,...fx}
      const frame=impactFrame(loss,hp,look)
      if(!frame){active.delete(id);return}
      entry={loss,frame,start:now-age/1000,speed:look.reactionSpeed/100,owner}
      active.set(id,entry)
    }
    if(!entry)return
    const elapsed=(now-entry.start)*1000*entry.speed
    if(elapsed<0||elapsed>=950){active.delete(id);return}
    entry.frame.age=elapsed
    return entry.frame
  }
}
