import {tribes} from '../domain/abilityBuilder.ts'
import {combined,isCombined} from '../domain/effects/combined.ts'
import {combinedFields,initialCombined} from './combinedFields.ts'
import {modes,type Mana} from '../domain/effects/mana.ts'
import {bonusSpells} from '../domain/effects/drawText.ts'
import {controlLabel} from '../domain/effects/control.ts'
import {controlFields} from './controlFields.ts'
import {schools} from '../domain/factions.ts'
import {costOps,drawKinds,type SearchDraw} from '../domain/effects/drawSearch.ts'
import {frostFields} from './frostFields.ts'
import {newFrost,frostLabel} from '../domain/effects/frostGroup.ts'
import {choiceLabel,newChoice} from '../domain/effects/cardChoice.ts'
import {choiceFields} from './choiceFields.ts'
import {copyLabel,newCopy} from '../domain/effects/cardCopy.ts'
import {copyFields} from './copyFields.ts'
import {groupLabel,newGroup} from '../domain/effects/groupStats.ts'
import {groupFields} from './groupFields.ts'
import {destroyTargets,type Destroy} from '../domain/effects/destroy.ts'
import {traps} from '../domain/effects/secrets.ts'
import {newCreation,templates} from '../domain/effects/creation.ts'
import {creationFields} from './creationFields.ts'
import {sequenceFields} from './sequenceFields.ts'
import type {DrawStep,Step} from '../domain/effects/model.ts'
import {directed} from '../domain/effects/filters.ts'
import {changeTarget,filterFields} from './targetFilters.ts'
import type {Controls} from './recipeControls.ts'

const isHit=(s:Step)=>'action' in s&&s.action==='damage'

export const groups={randomEnemy:'Случайный противник',randomEnemyUnit:'Случайное существо врага',
  allEnemies:'Все противники, включая героя',enemyUnits:'Все существа врага',allOthers:'Все остальные существа'}

export function draw(ui:Controls,s:DrawStep,replace:(next:DrawStep)=>void){
  ui.pick('Из колоды',{deck:'Верхняя карта',spellDeck:'Заклинание',expensiveDeck:'Стоимость от 5 маны',search:'По свойствам'},
    s.target,v=>{
      const amount=s.amount
      if(v==='search')replace({action:'draw',target:v,amount,kind:'spell'})
      else if(v==='deck'||v==='spellDeck'||v==='expensiveDeck')replace({action:'draw',target:v,amount})
    })
  ui.number('Количество карт',s.amount,n=>s.amount=n)
  if(s.target!=='search')return
  ui.pick('Порядок поиска',{top:'Сверху вниз',random:'Случайно'},s.random?'random':'top',v=>{
    if(v==='random')s.random=true
    else delete s.random
  })
  ui.pick('Тип карты',drawKinds,s.kind,v=>{
    s.kind=v as SearchDraw['kind']
    if(v!=='creature')delete s.tribe
    if(v!=='spell')delete s.school
  })
  if(s.kind==='creature')ui.pick('Тип существа',{any:'Любой',...tribes},s.tribe??'any',v=>{
    if(v==='any')delete s.tribe
    else s.tribe=v as keyof typeof tribes
  })
  if(s.kind==='spell')ui.pick('Школа',{any:'Любые заклинания',distinct:'Разные школы',...schools},s.school??'any',v=>{
    if(v==='any')delete s.school
    else s.school=v as SearchDraw['school']
  })
  ui.pick('Базовая стоимость',{any:'Любая',...costOps},s.cost?.op??'any',v=>{
    if(v==='any')delete s.cost
    else s.cost={op:v as keyof typeof costOps,value:s.cost?.value??5}
  })
  const cost=s.cost
  if(cost)ui.number('Мана',cost.value,n=>cost.value=n,0)
  ui.number('Изменение цены в руке',s.delta??0,n=>{
    if(n)s.delta=n
    else delete s.delta
  },-99)
  ui.note('Для скидки укажите отрицательное число. Если совпадений нет, усталость не растёт.')
  if(s.school==='distinct')ui.note('По одному заклинанию каждой школы. Заклинания без школы пропускаются.')
}

export function destroyFields(ui:Controls,s:Destroy,spell:boolean){
  ui.pick('Цель',destroyTargets,s.target,v=>changeTarget(s,v as Destroy['target']))
  filterFields(ui,s)
  if(!spell&&s.target!=='chosenUnit')ui.note('Само существо, разыгравшее боевой клич, исключается из выбора.')
  ui.note('Уничтожение обходит броню и божественный щит. Неуязвимые существа защищены.')
}

export function spellMode(ui:Controls,steps:Step[]){
  const s=steps[0]
  const mode='action' in s&&[...Object.keys(combined),'mana','secret','splash','armorVolley','markDraw','setAttack','control','freezeGroup','chooseCard','copyCards','groupStats','destroy','create','sequence','health','draw'].includes(s.action)?s.action:
    isHit(s)&&!directed(s)?'auto':'aim'
  ui.pick('Тип эффекта',{aim:'Урон или заморозка по цели',mana:'Мана и кристаллы',...combined,secret:'Секрет',splash:'Урон противнику и соседям',armorVolley:'Два залпа с расходом брони',control:controlLabel,freezeGroup:frostLabel,destroy:'Уничтожить существо',groupStats:groupLabel,copyCards:copyLabel,chooseCard:choiceLabel,create:'Создание и копирование существ',health:'Увеличение здоровья существа',setAttack:'Атака равна здоровью',auto:'Урон без выбора цели',draw:'Добор карт',markDraw:'Метка с добором после гибели',sequence:'Последовательность действий'},mode,v=>{
    const amount='action' in s&&s.action==='damage'?s.amount:3
    if(Object.hasOwn(combined,v)){steps[0]=initialCombined(v as keyof typeof combined);return}
    if(v==='mana'){steps[0]={action:'mana',target:'free',mode:'empty',amount:1};return}
    if(v==='secret'){steps[0]={action:'secret',target:'free',threshold:8};return}
    if(v==='splash'){steps[0]={action:'splash',target:'chosenCharacter',amount,adjacent:2};return}
    if(v==='armorVolley'){steps[0]={action:'armorVolley',target:'allOthers',amount,armor:4,extra:2};return}
    if(v==='markDraw'){steps[0]={action:'markDraw',target:'chosenUnit',amount:1};return}
    if(v==='setAttack'){steps[0]={action:'setAttack',target:'chosenUnit',from:'hp',duration:'turn'};return}
    if(v==='control'){steps[0]={action:'control',target:'chosenUnit',limit:'any',duration:'board',ready:false};return}
    if(v==='freezeGroup'){steps[0]=newFrost();return}
    if(v==='chooseCard'){steps[0]=newChoice();return}
    if(v==='copyCards'){steps[0]=newCopy();return}
    if(v==='groupStats'){steps[0]=newGroup(true);return}
    if(v==='destroy'){steps[0]={action:'destroy',target:'chosenUnit'};return}
    if(v==='create'){steps[0]=newCreation();return}
    if(v==='sequence'){
      const aimed='target' in s&&(s.target==='chosenUnit'||s.target==='chosenCharacter')
      const target=aimed&&s.target==='chosenCharacter'?'chosenCharacter':aimed?'chosenUnit':'free'
      const first='action' in s&&s.action==='draw'?{op:'draw' as const,amount:s.amount}:
        'action' in s&&s.action==='health'?{op:'health' as const,amount:s.amount}:
        {op:aimed?'damage' as const:'area' as const,amount}
      steps[0]={action:'sequence',target,steps:[first],...(aimed&&'filter' in s&&s.filter?{filter:s.filter}:{})}
      return
    }
    steps[0]=v==='health'?{action:'health',target:'chosenUnit',amount}:v==='draw'?{action:'draw',target:'deck',amount:1}:
      {action:'damage',target:v==='aim'?'chosenUnit':'enemyUnits',amount}
  })
  if('action' in s&&isCombined(s)){combinedFields(ui,s);return true}
  if(mode==='aim')return false
  if('action' in s&&s.action==='mana'){
    ui.pick('Эффект',modes,s.mode,v=>{
      const mode=v as Mana['mode']
      const base={action:'mana' as const,target:'free' as const,amount:s.amount}
      steps[0]=mode==='choice'||mode==='overflow'?{...base,mode,draw:'draw' in s?s.draw:1}:{...base,mode}
    })
    ui.number(s.mode==='temporary'?'Единиц маны':'Пустых кристаллов',s.amount,n=>s.amount=n,1,10)
    if('draw' in s)ui.number('Добор карт',s.draw,n=>s.draw=n,1,10)
    ui.note('Предел маны и кристаллов — 10. Пустые кристаллы заполняются в начале следующего хода.')
    return true
  }
  if('action' in s&&s.action==='secret'){
    ui.pick('Вид секрета',traps,'mode' in s?s.mode:'guard',mode=>{
      const base={action:'secret' as const,target:'free' as const}
      if(mode==='return')steps[0]={...base,mode,delta:-2}
      else if(mode==='snare')steps[0]={...base,mode,damage:4}
      else if(mode==='interpose')steps[0]={...base,mode,template:'guardian'}
      else if(mode==='ambush')steps[0]={...base,mode,template:'cobra'}
      else if(mode==='copy'||mode==='redirect')steps[0]={...base,mode}
      else steps[0]={...base,threshold:8}
    })
    if('mode' in s){
      if(s.mode==='return')ui.number('Изменение цены',s.delta,n=>s.delta=n,-99,99)
      if(s.mode==='snare')ui.number('Урон до атаки',s.damage,v=>s.damage=v)
      if(s.mode==='ambush'||s.mode==='interpose')ui.pick('Существо',Object.fromEntries(Object.entries(templates).map(([k,t])=>[k,t.name])),s.template,v=>s.template=v)
      return true
    }
    ui.number('Порог здоровья героя',s.threshold,n=>s.threshold=n)
    ui.note('Секрет раскрывается после несмертельного урона при остатке ОЗ не выше порога. До конца хода герой больше не получает урон.')
    return true
  }
  if('action' in s&&s.action==='splash'){
    ui.number('Урон основной цели',s.amount,n=>s.amount=n)
    ui.number('Урон каждому соседу',s.adjacent,n=>s.adjacent=n)
    ui.note('Выберите вражеское существо или героя. Соседи определяются по ряду до удара. У героя соседей нет.')
    return true
  }
  if('action' in s&&s.action==='armorVolley'){
    ui.number('Урон всем существам',s.amount,n=>s.amount=n)
    ui.number('Броня за второй залп',s.armor,n=>s.armor=n)
    ui.number('Урон второго залпа',s.extra,n=>s.extra=n)
    ui.note('После первого залпа можно потратить броню и ударить по выжившим существам обеих сторон. Если брони не хватает, расхода нет.')
    return true
  }
  if('action' in s&&s.action==='control'){controlFields(ui,s);return true}
  if('action' in s&&s.action==='freezeGroup'){frostFields(ui,s);return true}
  if('action' in s&&s.action==='chooseCard'){choiceFields(ui,s,next=>steps[0]=next);return true}
  if('action' in s&&s.action==='copyCards'){copyFields(ui,s);return true}
  if('action' in s&&s.action==='groupStats'){groupFields(ui,s,'play');return true}
  if('action' in s&&s.action==='destroy'){destroyFields(ui,s,true);return true}
  if('action' in s&&s.action==='create'){creationFields(ui,s,next=>steps[0]=next,true,false,true);return true}
  if('action' in s&&s.action==='sequence'){sequenceFields(ui,s);return true}
  if('action' in s&&s.action==='setAttack'){
    filterFields(ui,s)
    ui.pick('Атака до конца хода',{hp:'Текущее здоровье',maxHP:'Максимальное здоровье'},s.from,v=>s.from=v==='hp'?'hp':'maxHP')
    ui.note('Атака меняется вместе с выбранным значением здоровья. В конце хода снова действуют обычные характеристики.')
    return true
  }
  if('action' in s&&s.action==='health'){
    filterFields(ui,s)
    ui.number('Текущее и максимальное здоровье',s.amount,n=>s.amount=n)
    ui.pick('Защита от вражеских заклинаний',{none:'Нет',nextStart:'До начала вашего следующего хода'},s.enemyWard??'none',v=>{
      if(v==='none')delete s.enemyWard
      else s.enemyWard='nextStart'
    })
    if(s.enemyWard)ui.note('Защита действует только при прямом выборе цели. Прибавка к здоровью сохраняется.')
    return true
  }
  if('action' in s&&s.action==='markDraw'){
    ui.number('Карт после гибели',s.amount,n=>s.amount=n)
    ui.note('Выберите вражеское существо. Добор получает заклинатель, даже если цель перейдёт на другую сторону. Немота и очищение отрицательных эффектов снимают метку.')
    return true
  }
  if('action' in s&&s.action==='draw'){
    draw(ui,s,next=>steps[0]=next)
    if(s.target==='deck'){
      ui.pick('Если противник заморожен',{none:'Без дополнительной карты',...bonusSpells},s.frozenBonus??'none',v=>{
        if(v==='none')delete s.frozenBonus
        else s.frozenBonus=v as keyof typeof bonusSpells
      })
      if(s.frozenBonus)ui.note('После добора создаётся одно заклинание, если заморожен вражеский герой или хотя бы одно его существо.')
    }
  }
  if('action' in s&&s.action==='damage'){
    ui.pick('Цель',{...groups,allOthers:'Все существа'},s.target,v=>changeTarget(s,v as keyof typeof groups))
    filterFields(ui,s)
    ui.number('Урон',s.amount,n=>s.amount=n)
  }
  ui.title('Для розыгрыша отпусти карту над полем')
  return true
}
