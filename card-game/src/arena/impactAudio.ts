import {presets} from '../animation/presets.ts'
import {play,playAbsorb,unlockImpact} from '../audio.ts'
import {ArmorAudio} from '../armorAudio.ts'
import bank from '../heroes/armor.mp3?inline'
import type {Hit} from '../animation/arena.ts'
import type {Damage} from '../domain/creatureStates.ts'
import type {Settings} from '../creatures/settings.ts'

function strength(loss?:Damage){
  return !loss?.armor?0:loss.left?1:loss.hp?3:2
}

// A reciprocal strike or a whole row of simultaneous impacts shares one armor cue.
export function impactAudio(){
  const armor=new ArmorAudio(bank)
  let cue=0
  function sound(hit:Hit,contact:boolean){
    const level=contact?Math.max(strength(hit.direct),strength(hit.reply)):0
    cue=Math.max(cue,level)
    if(!hit.pulse?.frost&&(!level||hit.pulse))play(hit,contact)
  }
  function rattle(loss:Damage){
    cue=Math.max(cue,strength(loss))
    if(!loss.armor)play({material:loss.block?'shield':'flesh',params:presets.light},true)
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
  return {sound,rattle,flush,stop:()=>armor.stop()}
}
