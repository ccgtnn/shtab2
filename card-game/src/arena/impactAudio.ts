import {armorSound} from '../domain/actionFx.ts'
import {actionSound} from '../actionSound.ts'
import {contactSound,materialFor} from '../animation/material.ts'
import {deathPlan} from '../animation/cardCombat.ts'
import type {Arena} from '../animation/arena.ts'
import {presets} from '../animation/presets.ts'
import {play,playEnding,playAbsorb,unlockImpact} from '../audio.ts'
import {ArmorAudio} from '../armorAudio.ts'
import bank from '../heroes/armor.mp3'
import type {Hit} from '../animation/arena.ts'
import type {Damage} from '../domain/creatureStates.ts'
import type {appearance} from '../workshop/appearance.ts'
import type {Settings} from '../creatures/settings.ts'

function strength(loss?:Damage){
  return !loss?.armor?0:loss.left?1:loss.hp?3:2
}

// A reciprocal strike or a whole row of simultaneous impacts shares one armor cue.
export function impactAudio(arena:Arena,style:ReturnType<typeof appearance>){
  const armor=new ArmorAudio(bank)
  const guard=new ArmorAudio(bank)
  function gain(settings:Pick<Settings,'armorVolume'|'guardVoice'|'breakVoice'>){
    if(!settings.armorVolume)return
    const output=unlockImpact()
    if(output)void guard.play(output,'guard',settings).catch(()=>{})
  }
  let cue=0,generation=0
  function sound(hit:Hit,contact:boolean){
    const level=contact?Math.max(strength(hit.direct),strength(hit.reply)):0
    const selected=hit.pulse?.fx?.sound
    if(!selected||!armorSound(selected)||selected==='shield')cue=Math.max(cue,level)
    if(hit.pulse?.fx){
      if(contact&&(!hit.pulse.index||hit.pulse.fx.spread)){
        const fx=hit.pulse.fx
        if(fx.sound==='strike'&&hit.direct?.block)play({params:style.strike(fx).params,material:'shield'},true)
        else if(fx.sound!=='strike'||!level)actionSound(fx,style,false,false,hit.material)
      }
      return
    }
    if(hit.pulse?.frost)return
    // Preserve dedicated spell cues and the shared armor channel.
    if(hit.pulse?.storm||hit.pulse?.kind==='fire'){play(hit,contact);return}
    const material=contact?contactSound(hit.material,hit.direct):hit.material
    if(material&&(!level||hit.direct?.block))play({...hit,material},contact)
  }
  function rattle(loss:Damage,to:number){
    cue=Math.max(cue,strength(loss))
    const card=arena.card(to)
    const material=contactSound(card?materialFor(card.art,card.material):'flesh',loss)
    if(material)play({material,params:presets.light},true)
  }
  function flush(settings:Settings){
    if(!cue)return
    const level=cue
    cue=0
    if(level===1)return playAbsorb(settings.armorVolume)
    const output=unlockImpact()
    const stamp=generation
    if(output)void armor.play(output,level===3?'pierce':'break',settings)
      .catch(()=>{if(generation===stamp)playAbsorb(settings.armorVolume)})
  }
  // Preserve the cue across resizes. Rebirth re-arms the same slot.
  const played=new Set<number>()
  function death(id:number,settings:Settings,destroy=false,quiet=false){
    if(played.has(id))return
    played.add(id)
    if(quiet)return
    const {sound}=deathPlan(arena.card(id)?.profile?.deathFx,settings.deathStyle,destroy)
    if(sound!=='off')playEnding(sound,500)
  }
  function sync(){
    for(const id of played)if(arena.shown[id])played.delete(id)
  }
  return {sound,rattle,flush,gain,death,sync,stop(immediate=false){generation++;cue=0;guard.stop(immediate);armor.stop(immediate);played.clear()}}
}
