import {tribes} from '../domain/abilityBuilder.ts'
import {controlFields} from './controlFields.ts'
import {frostFields,schoolPriceFields} from './frostFields.ts'
import {newSchoolPrice} from '../domain/effects/schoolPrice.ts'
import {newFrost} from '../domain/effects/frostGroup.ts'
import {firstPriceFields} from './priceFields.ts'
import {newChoice} from '../domain/effects/cardChoice.ts'
import {choiceFields} from './choiceFields.ts'
import {newCopy} from '../domain/effects/cardCopy.ts'
import {copyFields} from './copyFields.ts'
import {newGroup} from '../domain/effects/groupStats.ts'
import {groupFields} from './groupFields.ts'
import {newCreation} from '../domain/effects/creation.ts'
import {creationFields} from './creationFields.ts'
import {parts,removable} from '../domain/effects/unitChanges.ts'
import {burnGroups} from '../domain/effects/modifiers.ts'
import {eventDefaults,eventFields,eventPicker,hints as eventHints} from './eventFields.ts'
import {isEvent,reactionOptions} from '../domain/effects/events.ts'
import {aimedFields} from './spellFields.ts'
import {directed} from '../domain/effects/filters.ts'
import {passiveFields} from './passiveFields.ts'
import type {CreatureRecipe,Step,Trigger} from '../domain/effects/model.ts'
import {changeTarget,filterFields} from './targetFilters.ts'
import {destroyFields,draw,groups} from './recipeActions.ts'
import type {Controls} from './recipeControls.ts'

import {triggers,options,actionKey,limits,type EventKey} from '../domain/effects/registry.ts'
function make(key:string,when:Trigger,n=1):Step{
  switch(key){
    case 'buffUnit':return {action:'buffUnit',target:'chosenUnit',amount:n,filter:{side:'ally',health:'any'}}
    case 'control':return {action:'control',target:'randomEnemyUnit',preferWounded:true}
    case 'freezeGroup':return newFrost()
    case 'schoolPrice':return newSchoolPrice()
    case 'chooseCard':return newChoice()
    case 'copyCards':return newCopy()
    case 'groupStats':return newGroup()
    case 'destroy':return {action:'destroy',target:'chosenUnit'}
    case 'create':return newCreation()
    case 'copyStats':return {action:'copyStats',target:'chosenUnit',part:'both'}
    case 'cleanse':return {action:'cleanse',target:'chosenUnit',part:'all'}
    case 'chargeWith':return {action:key,target:'self',tribe:'beast'}
    case 'recruit':return {action:key,target:'free',tribe:'beast',amount:Math.min(n,7),maxCost:3}
    case 'hunt':return {action:key,target:'chosenUnit',mode:'mark'}
    case 'selfHit':return {action:key,target:'ownHero',amount:n}
    case 'reflect':return {action:key,target:'enemyHero'}
    case 'enemyWave':return {action:key,target:'allEnemies',amount:n}
    case 'combo':return {action:'combo',target:'self',amount:n,mode:'buff'}
    case 'playSecret':case 'rearm':return {action:key,target:'free'}
    case 'retaliate':return {action:'retaliate',target:'randomEnemy',amount:n}
    case 'mana':return {action:'mana',target:'free',amount:Math.min(10,n),mode:'empty'}
    case 'healSelf':return {action:'healSelf',target:'self',amount:n}
    case 'grantShield':return {action:'grantShield',target:'randomAllyUnit'}
    case 'returnSelf':return {action:'returnSelf',target:'self'}
    case 'burn':return {action:'burn',target:'enemies',amount:n}
    case 'attack':return {action:'attack',target:'self',amount:n,duration:'board'}
    case 'restoreShield':return {action:'restoreShield',target:'shieldedUnit'}
    case 'healGrowth':return {action:'healGrowth',target:'healedUnit',amount:1}
    case 'growth':return {action:'growth',target:'self',amount:n}
    case 'mend':return {action:'mend',target:'mostWounded',amount:n}
    case 'draw':return {action:'draw',target:'deck',amount:1}
    case 'damage':return {action:'damage',target:when==='death'?'randomEnemy':'chosenUnit',amount:n}
    case 'count':return {action:'heal',target:'ownHero',amount:{count:'enemyUnits',factor:n,cap:12}}
    case 'targetHeal':return {action:'heal',target:'chosenCharacter',amount:n}
    case 'heal':return {action:'heal',target:'ownHero',amount:n}
    default:return {action:'armor',target:'ownHero',amount:n}
  }
}
function finalStep(s?:Step){
  return s&&('if' in s||'part' in s||s.action==='create'&&s.target==='chosenUnit'||s.action==='freezeGroup'||s.action==='chooseCard'||s.action==='destroy'||s.action==='hunt'||s.action==='buffUnit'||s.action==='damage'||s.target==='chosenCharacter')
}
function fields(ui:Controls,when:EventKey,steps:Step[],lastBlock:boolean,remove:()=>void,persistent=false){
  const choices=(last:boolean)=>persistent?reactionOptions(when,true):options(when,last)
  const locked=when==='enter'&&finalStep(steps.at(-1))
  steps.forEach((s,i)=>{
    if('if' in s){
      ui.title('Урон по условию')
      aimedFields(ui,steps,i,false)
      ui.tools(undefined,()=>{steps.splice(i,1);if(!steps.length)remove()})
      return
    }
    if(s.action==='freeze'||s.action==='sequence')return
    const n=s.amount??1
    const key=actionKey(s)!
    ui.pick(i?'Затем · '+(i+1):'Действие',choices(lastBlock&&i===steps.length-1),key,
      v=>steps[i]=make(v,when,typeof n==='number'?n:n.factor))
    if(s.action==='control')controlFields(ui,s)
    else if(s.action==='freezeGroup')frostFields(ui,s)
    else if(s.action==='schoolPrice')schoolPriceFields(ui,s)
    else if(s.action==='chooseCard')choiceFields(ui,s,next=>steps[i]=next)
    else if(s.action==='copyCards')copyFields(ui,s)
    else if(s.action==='groupStats')groupFields(ui,s,when)
    else if(s.action==='destroy')destroyFields(ui,s,false)
    else if(s.action==='create')creationFields(ui,s,next=>steps[i]=next,when==='enter'&&lastBlock&&i===steps.length-1,when==='death')
    else if('part' in s){
      if(s.action==='copyStats'){
        ui.pick('Что скопировать',parts,s.part,v=>s.part=v as typeof s.part)
        ui.note('Значения берутся в момент выбора. Способности и броня не копируются.')
      }else{
        ui.pick('Что снять',removable,s.part,v=>s.part=v as typeof s.part)
        ui.note('Собственные способности и внешние ауры сохраняются. Потерянные ОЗ не восстанавливаются.')
      }
      filterFields(ui,s)
    }
    else if(s.action==='chargeWith'||s.action==='recruit'){
      ui.pick('Тип существа',tribes,s.tribe,v=>s.tribe=v as keyof typeof tribes)
      if(s.action==='recruit'){
        ui.number('Существ',s.amount,v=>s.amount=v,1,7)
        ui.number('Не дороже',s.maxCost,v=>s.maxCost=v,0)
      }
    }
    else if(s.action==='hunt'){
      ui.pick('Действие охоты',{mark:'Отметить врага',hit:'Урон отмеченному',execute:'Уничтожение и урон герою'},s.mode,mode=>{
        if(mode==='hit'||mode==='execute')steps[i]={action:'hunt',target:'chosenUnit',mode,amount:s.amount??3}
        else steps[i]=make('hunt',when)
      })
      if(s.mode!=='mark')ui.number(s.mode==='execute'?'Предел урона':'Базовый урон',s.amount,v=>s.amount=v)
    }
    else if(s.action==='buffUnit'){ui.number('Атака и здоровье',s.amount,x=>s.amount=x);filterFields(ui,s)}
    else if(s.action==='reflect')ui.note('Вражескому герою наносится такое же количество урона.')
    else if(s.action==='selfHit'||s.action==='enemyWave')ui.number('Урон',s.amount,x=>s.amount=x)
    else if(s.action==='combo'){
      ui.pick('За предыдущие карты',{buff:'Усиление',draw:'Добор',perCard:'Усиление за каждую карту'},s.mode,v=>s.mode=v as typeof s.mode)
      ui.number(s.mode==='draw'?'Карт':'Атака и здоровье',s.amount,x=>s.amount=x)
    }
    else if(s.action==='retaliate')ui.number('Урон случайному противнику',s.amount,x=>s.amount=x)
    else if(s.action==='rearm'||s.action==='playSecret')ui.note('Только если есть место и такой секрет ещё не активен.')
    else if(s.action==='mana')ui.number('Пустых кристаллов',s.amount,x=>s.amount=x,1,10)
    else if(s.action==='grantShield')ui.note('Щит получает одно случайное выжившее союзное существо.')
    else if(s.action==='restoreShield')ui.note('Щит возвращается существу, которое его потеряло.')
    else if(s.action==='returnSelf')ui.note('В руку владельца вернётся исходная карта без временных усилений, если есть место.')
    else if(s.action==='burn'){
      ui.pick('Наложить на',burnGroups,s.target,v=>s.target=v as typeof s.target)
      ui.number('Уровни горения',s.amount,x=>s.amount=x)
    }
    else if(s.action==='healGrowth')ui.number('Множитель лечения',s.amount,x=>s.amount=x)
    else if(s.action==='draw')draw(ui,s,next=>steps[i]=next)
    else if(s.action==='damage'){
      if(when==='enter')ui.pick('Цель',{chosenUnit:'Выбранное существо',chosenCharacter:'Выбранный персонаж',...groups},
        s.target,v=>changeTarget(s,v as typeof s.target))
      ui.number('Урон',s.amount,x=>s.amount=x)
      if(when==='enter'){
        if(directed(s))aimedFields(ui,steps,i,false)
        else filterFields(ui,s)
      }
    }else if(typeof n==='number'){
      if(s.action==='heal'&&s.target==='chosenCharacter')filterFields(ui,s)
      if(s.action==='attack')ui.pick('Срок усиления',{board:'Пока существо на поле',turn:'До конца хода'},s.duration,
        v=>s.duration=v==='turn'?'turn':'board')
      ui.number(s.action==='armor'?'Броня':s.action==='attack'?'Бонус атаки':s.action==='growth'?'Бонус здоровья':'Лечение',n,x=>s.amount=x)
      if(s.action==='mend')ui.note('Выбирается союзное существо с наибольшей потерей ОЗ. При равенстве — первое слева.')
    }
    else{
      ui.number('За каждого врага',n.factor,x=>n.factor=x)
      ui.number('Предел лечения',n.cap,x=>n.cap=x)
    }
    ui.tools(i>0&&!(locked&&i===steps.length-1)?()=>{
      const prev=steps[i-1]
      steps[i-1]=s
      steps[i]=prev
    }:undefined,()=>{
      steps.splice(i,1)
      if(!steps.length)remove()
    },steps.length<limits.steps&&!(locked&&i===steps.length-1)?()=>steps.splice(i+1,0,structuredClone(s)):undefined,
      false,i+1<steps.length-(locked?1:0)?()=>{[steps[i],steps[i+1]]=[steps[i+1],s]}:undefined)
  })
  if(steps.length<limits.steps)ui.pick(locked?'Добавить перед последним действием':'Добавить действие',
    {'':'＋ Выбрать действие',...choices(lastBlock&&!locked)},'',key=>{
      if(key)steps.splice(steps.length-(locked?1:0),0,make(key,when))
    })
}

export function creature(ui:Controls,r:CreatureRecipe){
  ui.page('keywords','Ключевые слова',r.keywords.length,'Можно выбрать несколько. Рывок и Натиск заменяют друг друга.',()=>{
    ui.traits(r.keywords)
  })
  passiveFields(ui,r.auras)
  firstPriceFields(ui,r)
  const hints={
    ...eventHints,
    enter:'Срабатывает при розыгрыше из руки. Выбор цели, урон или уничтожение завершают цепочку.',
    death:'После гибели существа действия выполняются по порядку.',
    selfDamaged:'Когда существо получает урон, его герой получает броню с учётом заданного лимита.'
  }
  for(const when of Object.keys(triggers) as EventKey[]){
    const blocks=r.effects.filter(e=>e.when===when)
    const room=r.effects.length<limits.blocks
    const add=(index:number)=>{
      if(!room){ui.note('Достигнут предел в 8 блоков событий.');return}
      const before=blocks[index]
      ui.pick(before?'Новый блок перед завершающим':'Добавить блок',{'':'＋ Выбрать действие',...options(when,!before)},'',key=>{
        const pos=before?r.effects.indexOf(before):r.effects.length
        r.effects.splice(pos,0,{when,...eventDefaults(when),steps:[make(key,when)]})
        ui.select(when+index)
      })
    }
    if(!blocks.length&&isEvent(when))continue
    if(!blocks.length)ui.page(when,triggers[when],0,hints[when],()=>add(0))
    const terminal=when==='enter'&&finalStep(blocks.at(-1)?.steps.at(-1))
    blocks.forEach((block,i)=>{
      const name=triggers[when]+(blocks.length>1?' · '+(i+1):'')
      const last=i===blocks.length-1
      const fixed=terminal&&last
      const pos=r.effects.indexOf(block)
      const remove=()=>{
        r.effects.splice(pos,1)
        ui.select(blocks.length===1?(isEvent(when)?'events':when):when+Math.min(i,blocks.length-2))
      }
      ui.page(when+i,name,block.steps.length,hints[when],()=>{
        ui.tools(i&&!fixed?()=>{
          const prev=r.effects.indexOf(blocks[i-1])
          ;[r.effects[prev],r.effects[pos]]=[block,blocks[i-1]]
          ui.select(when+(i-1))
        }:undefined,remove,room&&!fixed?()=>{
          r.effects.splice(pos+1,0,structuredClone(block))
          ui.select(when+(i+1))
        }:undefined,true,i+1<blocks.length-(terminal?1:0)?()=>{
          const next=r.effects.indexOf(blocks[i+1])
          ;[r.effects[next],r.effects[pos]]=[block,blocks[i+1]]
          ui.select(when+(i+1))
        }:undefined)
        eventFields(ui,block)
        fields(ui,when,block.steps,last,remove,!!block.duration)
        if(fixed)ui.note('Завершающий блок нельзя переместить или скопировать. Новый блок будет выполнен перед ним.')
        add(blocks.length-(terminal?1:0))
      })
    })
  }
  eventPicker(ui,r)
}
