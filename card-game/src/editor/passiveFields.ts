import {auras,auraTargets,aura} from '../domain/abilityBuilder.ts'
import type {Aura,AuraTarget} from '../domain/cards.ts'
import {limits} from '../domain/effects/registry.ts'
import type {Controls} from './recipeControls.ts'

const names={...auras,otherBeasts:'Бонус атаки'}
function initial(kind:string){
  return aura({aura:kind as Aura['kind'],auraValue:1,auraHealth:1})!
}
export function passiveFields(ui:Controls,list:Aura[]){
  ui.page('passive','Ауры',list.length,'Действуют одновременно, пока источник на поле и без немоты.',()=>{
    if(list.length<limits.auras){
      const add=(kind:string)=>{list.push(initial(kind));ui.select('aura'+(list.length-1))}
      ui.choices('Добавить ауру',names,'',add)
    }else ui.note('Достигнут предел в 8 аур.')
    if(list.length)ui.note('Для настройки выберите нужную ауру в списке способностей.')
  })
  list.forEach((a,i)=>{
    const key='aura'+i
    ui.page(key,names[a.kind],i+1,'Аура · действует непрерывно. Порядок влияет только на текст.',()=>{
      ui.pick('Эффект ауры',names,a.kind,k=>list[i]=initial(k))
      if(a.kind==='beastCharge'||a.kind==='otherBeasts'){
        ui.choices('На кого действует',auraTargets,a.target??'beast',v=>a.target=v as AuraTarget)
        const self=a.self??a.kind==='beastCharge'
        ui.checks([{label:'Включая источник, если подходит по типу',active:self,toggle:()=>a.self=!self}])
      }
      if('attack' in a)ui.number('Бонус атаки',a.attack,n=>a.attack=n)
      if('health' in a)ui.number('Бонус здоровья',a.health,n=>a.health=n)
      if('amount' in a)ui.number(a.kind==='tax'?'Доплата врага за заклинание':'Скидка на заклинание',a.amount,n=>a.amount=n)
      ui.tools(i?()=>{
        ;[list[i-1],list[i]]=[a,list[i-1]]
        ui.select('aura'+(i-1))
      }:undefined,()=>{
        list.splice(i,1)
        ui.select(list.length?'aura'+Math.min(i,list.length-1):'passive')
      },list.length<limits.auras?()=>{
        list.splice(i+1,0,structuredClone(a))
        ui.select('aura'+(i+1))
      }:undefined,true)
      if(list.length<limits.auras)ui.button('＋ Добавить ауру',()=>ui.select('passive'))
    })
  })
}
