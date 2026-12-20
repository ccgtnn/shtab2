import {ending,pairedVoice} from './domain/combatFx.ts'
import {playAbsorb,abilityTone,fireAudio,mixer,playEnding,prepareFire,unlock,unlockImpact} from './audio.ts'
import {isFrost} from './animation/frost.ts'
import {isIce} from './animation/ice.ts'
import type {Strike} from './animation/magic.ts'
import {iceCue,stopIceCue} from './frost/audio.ts'
import {ArmorAudio} from './armorAudio.ts'
import bank from './heroes/armor.mp3'
import type {Settings} from './creatures/settings.ts'
import type {ActionFx} from './domain/actionFx.ts'

const primary=new ArmorAudio(bank),secondary=new ArmorAudio(bank)
export function stopActionSound(){
  stopIceCue()
  primary.stop(true)
  secondary.stop(true)
}
export function prepareSound(fx:ActionFx){
  if(fx.sound==='fire')return prepareFire()
  if(fx.sound==='lightning')return unlock()
  if(fx.sound!=='off')unlockImpact()
}

export function actionSound(fx:ActionFx,unit:Settings,launch=false,second=false){
  const variant=fx.sound===fx.visual?fx.variant:undefined
  if(fx.sound==='off')return
  if(fx.sound==='ice'&&fx.visual==='freeze'&&fx.variant&&isFrost(fx.variant))
    return iceCue(fx.variant,launch?'cast':'hit',fx.ms)
  if(fx.sound==='ice')return iceCue(variant&&isIce(variant)?variant:'shard',launch?'cast':'hit',fx.ms)
  if(fx.sound==='fire'){
    const shot={id:-1,kind:variant==='meteor'?'meteor' as const:'fireball' as const}
    fireAudio.cue(shot,launch?'start':'contact',1)
    if(launch)fireAudio.cue(shot,'rush',1)
    return
  }
  if(fx.sound==='lightning'){
    if(launch){
      if(variant!=='spark')mixer.cue(variant==='judgment'?'charge':'shortCharge')
    }else mixer.contact(variant==='chain'?undefined:(variant??'bolt') as Strike,0)
    return
  }
  if(launch)return
  if(fx.sound==='destroy'){
    const style=ending(variant,unit.deathStyle)
    return playEnding(pairedVoice(style),fx.ms+400)
  }
  if(fx.sound==='absorb')return playAbsorb(fx.armorVolume??unit.armorVolume)
  if(fx.sound==='fracture'||fx.sound==='shield'||fx.sound==='pierce'){
    const out=unlockImpact()
    const armor=second?secondary:primary
    const gain=fx.sound==='shield'
    const key=gain?'guardVoice':'breakVoice'
    const cue=gain?'guard':fx.sound==='pierce'?'pierce':'break'
    if(out)void armor.play(out,cue,{...unit,[key]:fx[key]??unit[key],armorVolume:fx.armorVolume??unit.armorVolume}).catch(()=>{})
    return
  }
  abilityTone(fx.sound)
}
