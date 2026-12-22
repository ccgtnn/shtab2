import {contactSound,materialFor} from '../animation/material.ts'
import {deathPlan} from '../animation/cardCombat.ts'
import type {Arena} from '../animation/arena.ts'
import {presets} from '../animation/presets.ts'
import {play,playDeath,playAbsorb,unlockImpact} from '../audio.ts'
import {ArmorAudio} from '../armorAudio.ts'
import bank from '../heroes/armor.mp3?inline'
import type {Hit} from '../animation/arena.ts'
import type {Damage} from '../domain/creatureStates.ts'
import type {Settings} from '../creatures/settings.ts'

function strength(loss?:Damage){
  return !loss?.armor?0:loss.left?1:loss.hp?3:2
}

// A reciprocal strike or a whole row of simultaneous impacts shares one armor cue.
export function impactAudio(arena:Arena){
  const armor=new ArmorAudio(bank)
  const guard=new ArmorAudio(bank)
  const unitGuard=new ArmorAudio(bank)
  function prepareGain(hero:number,unit:number){
    const output=unlockImpact()
    if(!output)return
    if(hero)void guard.prepare(output).catch(()=>{})
    if(unit)void unitGuard.prepare(output).catch(()=>{})
  }
  function gain(settings:Pick<Settings,'armorVolume'|'guardVoice'|'breakVoice'>){
    if(!settings.armorVolume)return
    const output=unlockImpact()
    if(output)void guard.play(output,'guard',settings).catch(()=>{})
  }
  function unitGain(settings:Pick<Settings,'armorVolume'|'guardVoice'|'breakVoice'>){
    if(!settings.armorVolume)return
    const output=unlockImpact()
    if(output)void unitGuard.play(output,'guard',{...settings,armorVolume:settings.armorVolume*.65}).catch(()=>{})
  }
  let cue=0
  function sound(hit:Hit,contact:boolean){
    const level=contact?Math.max(strength(hit.direct),strength(hit.reply)):0
    cue=Math.max(cue,level)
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
    if(output)void armor.play(output,level===3?'pierce':'break',settings)
      .catch(()=>playAbsorb(settings.armorVolume))
  }
  // Preserve the cue across resizes. Rebirth re-arms the same slot.
  const played=new Set<number>()
  function death(id:number,settings:Settings,destroy=false){
    if(played.has(id))return
    played.add(id)
    const {sound}=deathPlan(arena.card(id)?.profile?.deathFx,settings.deathStyle,destroy)
    if(sound!=='off')playDeath(sound,false,500)
  }
  function sync(){
    for(const id of played)if(arena.shown[id])played.delete(id)
  }
  return {sound,rattle,flush,prepareGain,unitGain,gain,death,sync,stop(){cue=0;guard.stop();unitGuard.stop();armor.stop();played.clear()}}
}
