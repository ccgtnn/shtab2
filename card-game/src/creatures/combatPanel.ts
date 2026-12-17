import {isStrike,showsRebirth} from './combat.ts'
import {ArmorAudio} from '../armorAudio.ts'
import {play,playAbsorb,unlockImpact} from '../audio.ts'
import bank from '../heroes/armor.mp3?inline'
import type {Frame} from '../animation/reaction.ts'
import {choices,type Settings} from './settings.ts'

export type Run={start:number,loop:boolean,contact:(frame:Frame)=>void}
export function combatPanel(begin:(run:Run)=>void,clear:()=>void,change:(reaction:Settings['reaction'])=>void){
  const panel=document.querySelector<HTMLElement>('#unitCombat')!
  const action=panel.querySelector('select')!
  const info=panel.querySelector('small')!
  const loop=panel.querySelector('input')!
  const apply=panel.querySelector<HTMLButtonElement>('#strike')!
  const restore=panel.querySelector<HTMLButtonElement>('#restore')!
  const sound=panel.querySelector<HTMLButtonElement>('#sound')!
  const armor=new ArmorAudio(bank)
  let current:Settings
  let audible=true
  for(const [id,title] of Object.entries(choices.reaction))action.add(new Option(title,id))
  action.onchange=()=>change(action.value as Settings['reaction'])
  function stop(){
    armor.stop()
    restore.disabled=true
    apply.textContent='Показать'
    loop.checked=false
  }
  function reset(){
    stop()
    info.textContent=hint(current)
    clear()
  }
  sound.onclick=()=>{
    audible=!audible
    sound.setAttribute('aria-pressed',String(audible))
    sound.textContent=audible?'Звук вкл':'Звук выкл'
    if(!audible)armor.stop()
  }
  function hint(s:Settings){
    if(s.reaction==='lethal')return 'Урон равен сумме ОЗ и брони. Только демонстрация.'
    if(s.reaction==='heal'&&s.hp>=s.maxHP)return 'Для демонстрации лечения отряд временно ранен.'
    if(['break','absorb','pierce'].includes(s.reaction))return 'Для примера подобрана временная броня.'
    return 'Изменения действуют только в демонстрации'
  }
  function start(){
    const s=current
    const output=audible?unlockImpact():undefined
    const failed=()=>{info.textContent='Звук недоступен. Показ продолжается.'}
    armor.stop()
    if(output&&s.armorVolume&&(isStrike(s.reaction)||s.reaction==='guard'))void armor.prepare(output).catch(failed)
    restore.disabled=false
    apply.textContent='Повторить'
    info.textContent=hint(s)
    begin({start:0,loop:loop.checked,contact(f){
      const {before:a,after:b}=f
      info.textContent='ОЗ '+a.hp+' → '+b.hp+' / '+b.maxHP+' · Броня '+a.armor+' → '+b.armor+' · Атака '+a.attack+' → '+b.attack
      if(showsRebirth(s))
        info.textContent='ОЗ '+a.hp+' → 0 → '+a.hp+' · Возврат исходного образца'
      if(!audible||!f.sound)return
      if(!output){failed();return}
      if(f.sound==='hit')play(f,true)
      else if(f.sound==='absorb')playAbsorb(s.armorVolume)
      else void armor.play(output,f.sound,s).catch(failed)
    }})
  }
  apply.onclick=start
  restore.onclick=reset
  loop.onchange=()=>loop.checked?start():reset()
  return (show:boolean,s:Settings,needsUnit:boolean)=>{
    stop()
    current=s
    panel.hidden=!show
    document.querySelector<HTMLElement>('#fxTabs')!.hidden=show
    action.value=s.reaction
    apply.disabled=loop.disabled=needsUnit
    info.textContent=needsUnit?'Нажмите на отряд для демонстрации.':hint(s)
  }
}
