import type {Material} from './animation/material.ts'
import {ending,pairedVoice} from './domain/combatFx.ts'
import {play,playAbsorb,abilityTone,fireAudio,mixer,playEnding,prepareFire,unlock,unlockImpact} from './audio.ts'
import {isFrost} from './animation/frost.ts'
import {isIce} from './animation/ice.ts'
import type {Strike} from './animation/magic.ts'
import {iceCue,stopIceCue} from './frost/audio.ts'
import {ArmorAudio} from './armorAudio.ts'
import bank from './heroes/armor.mp3'
import type {appearance} from './workshop/appearance.ts'
import type {ActionFx} from './domain/actionFx.ts'

const primary=new ArmorAudio(bank),secondary=new ArmorAudio(bank)
export function stopActionSound(){
  stopIceCue()
  fireAudio.stop(-1);fireAudio.stop(-2)
  mixer.stopActions()
  primary.stop(true)
  secondary.stop(true)
}
export function prepareSound(fx:ActionFx){
  if(fx.sound==='fire')return prepareFire()
  if(fx.sound==='lightning')return unlock()
  if(fx.sound!=='off')unlockImpact()
}

export function actionSound(fx:ActionFx,style:ReturnType<typeof appearance>,launch=false,second=false,target:Material='flesh'){
  const unit=style.unit
  const variant=fx.sound===fx.visual?fx.variant:undefined
  if(fx.sound==='off')return
  if(fx.sound==='strike'){
    const {params,voice}=style.strike(fx,target)
    const dash=fx.ms*params.dash/(params.windup+params.dash)
    return play({params:{...params,dash},material:voice},!launch,launch?fx.ms-dash:0)
  }
  if(fx.sound==='ice'&&fx.visual==='freeze'&&fx.variant&&isFrost(fx.variant))
    return iceCue(fx.variant,launch?'cast':'hit',fx.ms,style.ice(fx).volume,second)
  if(fx.sound==='ice')return iceCue(variant&&isIce(variant)?variant:'shard',launch?'cast':'hit',fx.ms,style.ice(fx).volume,second)
  if(fx.sound==='fire'){
    const level=style.magic(fx).volume/100
    const shot={id:second?-2:-1,kind:variant==='meteor'?'meteor' as const:'fireball' as const}
    fireAudio.cue(shot,launch?'start':'contact',1,level)
    if(launch)fireAudio.cue(shot,'rush',1,level,fx.ms)
    return
  }
  if(fx.sound==='lightning'){
    const spell=variant==='chain'?undefined:(variant??'bolt') as Strike
    const channel={...style.magic(fx),second}
    if(launch)mixer.actionCharge(spell,fx.ms,channel)
    else mixer.contact(spell,0,channel)
    return
  }
  if(launch)return
  if(fx.sound==='destroy'){
    const endingStyle=ending(variant,unit.deathStyle)
    return playEnding(pairedVoice(endingStyle),fx.ms+400)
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
