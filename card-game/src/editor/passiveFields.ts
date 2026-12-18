import {auras,auraTargets,hasAuraTarget} from '../domain/abilityBuilder.ts'
import type {Recipe} from '../domain/effects/model.ts'
import type {Controls} from './recipeControls.ts'

export function passiveFields(ui:Controls,r:Recipe){
  const p=r.passive??{}
  const sync=()=>{
    if(Object.keys(p).length)r.passive=p
    else delete r.passive
  }
  ui.page('passive','Ауры',p.aura?1:0,'Аура действует, пока это существо на поле и не под немотой.',()=>{
    ui.choices('Эффект ауры',{...auras,'':'Без ауры'},p.aura??'',v=>{
      if(v)p.aura=v as typeof p.aura
      else delete p.aura
      if(!hasAuraTarget(v))delete p.auraTarget
      if(!v||v==='beastCharge')delete p.auraValue
      else p.auraValue??=1
      if(v==='void')p.auraHealth??=1
      else delete p.auraHealth
      sync()
    })
    if(hasAuraTarget(p.aura))ui.choices('На кого действует',auraTargets,p.auraTarget??'beast',v=>{
      p.auraTarget=v as typeof p.auraTarget
      sync()
    })
    if(p.auraValue)ui.number(p.aura==='tax'?'Доплата врага за заклинание':p.aura==='discount'?'Скидка на заклинание':'Бонус атаки',p.auraValue,n=>p.auraValue=n)
    if(p.auraHealth)ui.number('Бонус здоровья',p.auraHealth,n=>p.auraHealth=n)
  })
}
