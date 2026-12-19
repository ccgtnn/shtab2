import {costRange} from './priceFields.ts'
import {graveOrders,graveSides,type GraveFilter} from '../domain/effects/graveyard.ts'
import {keywords,tribes} from '../domain/abilityBuilder.ts'
import {templates,tokenArt,newCreation,type Creation,type Grant} from '../domain/effects/creation.ts'
import {filterFields} from './targetFilters.ts'
import type {Controls} from './recipeControls.ts'

function graveFields(ui:Controls,f:GraveFilter){
  ui.pick('Чьи существа',graveSides,f.side,v=>f.side=v as GraveFilter['side'])
  ui.pick('Как выбрать',graveOrders,f.order,v=>f.order=v as GraveFilter['order'])
  ui.pick('Тип погибшего',{any:'Любой',...tribes},f.tribe??'any',v=>{
    if(v==='any')delete f.tribe
    else f.tribe=v as GraveFilter['tribe']
  })
  costRange(ui,f)
  ui.note('Выбирается одна запись за всю партию. Она остаётся на кладбище.'+
    (f.order==='lowest'||f.order==='highest'?' При равной стоимости берётся последнее погибшее существо.':''))
}

export function creationFields(ui:Controls,s:Creation,replace:(next:Creation)=>void,copy=true,death=false){
  const sources:Record<string,string>={free:'Настраиваемый токен',grave:'Кладбище · воскрешение'}
  sources.deck='Из своей колоды'
  if(copy)sources.chosenUnit='Копия существа на поле'
  ui.pick('Источник существа',sources,'deck' in s?'deck':'grave' in s?'grave':s.target,v=>{
    const {amount,zone}=s
    const base={action:'create' as const,amount,zone,...('stats' in s?{stats:s.stats}:{})}
    if(v==='deck')replace({action:'create',amount,zone:'board',target:'free',deck:true})
    else if(v==='grave')replace({...base,target:'free',grave:{side:'ally',order:'latest'}})
    else replace(v==='free'?{...newCreation(),amount,zone}:{...base,target:'chosenUnit'})
  })
  if('deck' in s){
    ui.number('Количество',s.amount,n=>s.amount=n,1,7)
    ui.note('Первое существо сверху уходит из колоды в правый край ряда без боевого клича. Если места нет, карта сгорает.')
    return
  }
  if(!death)ui.pick('Куда добавить',{board:'На своё поле',hand:'В свою руку'},s.zone,v=>s.zone=v as Creation['zone'])
  ui.number('grave' in s?'Количество копий':'Количество',s.amount,n=>s.amount=n,1,7)
  ui.note(s.zone==='board'?'До заполнения ряда. Боевой клич при призыве не срабатывает.':'В руку попадут только те карты, для которых есть место.')
  if(!('token' in s)){
    if('grave' in s)graveFields(ui,s.grave)
    else filterFields(ui,s)
    ui.pick('Характеристики',{base:'Как у исходной карты',fixed:'Задать вручную'},s.stats?'fixed':'base',v=>{
      if(v==='base')delete s.stats
      else s.stats={attack:1,health:1}
    })
    const stats=s.stats
    if(stats){
      ui.number('Атака копии',stats.attack,n=>stats.attack=n,0)
      ui.number('Здоровье копии',stats.health,n=>stats.health=n)
    }
    ui.note('Копируются способности карты без ран и эффектов, полученных в бою.')
    return
  }
  const t=s.token
  ui.group('token',()=>t.name+' · '+t.attack+'/'+t.health+' · '+t.cost+' ед. маны',true,()=>{
    ui.pick('Шаблон',{'':'Выбрать заготовку',...Object.fromEntries(Object.entries(templates).map(([key,x])=>[key,x.name]))},'',v=>{
      if(templates[v])s.token=structuredClone(templates[v])
    })
    ui.text('Название токена',t.name,v=>t.name=v)
    ui.pick('Иллюстрация',tokenArt,t.art,v=>t.art=v)
    ui.pick('Тип существа',{none:'Без типа',...tribes},t.tribe??'none',v=>{
      if(v==='none')delete t.tribe
      else t.tribe=v as keyof typeof tribes
    })
    ui.number('Атака токена',t.attack,n=>t.attack=n,0)
    ui.number('Здоровье токена',t.health,n=>t.health=n)
    ui.number('Стоимость в руке',t.cost,n=>t.cost=n,0,10)
  })
  ui.group('tokenKeys','Ключевые слова · '+t.keywords.length,false,()=>ui.traits(t.keywords))
  if(death)return
  ui.group('tokenGrant','Дополнительное свойство'+(s.grant?' · активно':''),!!s.grant,()=>{
    ui.pick('Условие получения',{none:'Не добавлять',enemy:'Здоровье противника',ally:'Здоровье своего героя'},s.grant?.side??'none',v=>{
      if(v==='none')delete s.grant
      else s.grant={op:'max',hp:12,keyword:'charge',...s.grant,side:v as Grant['side']}
    })
    const g=s.grant
    if(g){
      ui.pick('Сравнение',{max:'Не больше',min:'Не меньше'},g.op,v=>g.op=v as Grant['op'])
      ui.number('Порог ОЗ',g.hp,n=>g.hp=n)
      ui.pick('Добавить свойство',keywords,g.keyword,v=>g.keyword=v as Grant['keyword'])
      ui.note('Условие проверяется при создании. Броня не учитывается.')
    }
  })
}
