import {keywords,tribes} from '../domain/abilityBuilder.ts'
import {templates,tokenArt,newCreation,type Creation,type Grant} from '../domain/effects/creation.ts'
import {filterFields} from './targetFilters.ts'
import type {Controls} from './recipeControls.ts'

export function creationFields(ui:Controls,s:Creation,replace:(next:Creation)=>void,copy=true,death=false){
  if(copy)ui.pick('Источник существа',{free:'Настраиваемый токен',chosenUnit:'Копия существа на поле'},s.target,v=>{
    const {amount,zone}=s
    replace(v==='free'?{...newCreation(),amount,zone}:{action:'create',amount,zone,target:'chosenUnit'})
  })
  if(!death)ui.pick('Куда добавить',{board:'На своё поле',hand:'В свою руку'},s.zone,v=>s.zone=v as Creation['zone'])
  ui.number('Количество',s.amount,n=>s.amount=n,1,7)
  ui.note(s.zone==='board'?'До заполнения ряда. Боевой клич при призыве не срабатывает.':'В руку попадут только те карты, для которых есть место.')
  if(s.target==='chosenUnit'){
    filterFields(ui,s)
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
