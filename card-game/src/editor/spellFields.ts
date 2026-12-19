import {playFilters,type PlayFilter} from '../domain/effects/playHistory.ts'
import {conditionText,branchHint} from '../domain/effects/filters.ts'
import type {Filter,Step} from '../domain/effects/model.ts'
import {changeTarget,filterFields,filters} from './targetFilters.ts'
import {spellMode} from './recipeActions.ts'
import type {Controls} from './recipeControls.ts'

type Branch=Extract<Step,{if:'matches'}>
type Aim=Branch['target']

function presets(unit:boolean):Record<string,Filter>{
  const basic:Filter={side:'either',health:'any'}
  const result:Record<string,Filter>={
    wounded:{...basic,health:'wounded'},full:{...basic,health:'full'},frozen:{...basic,frozen:true},burning:{...basic,burning:true},
    enemy:{...basic,side:'enemy'},health:{...basic,limit:{stat:'health',op:'max',value:3}}
  }
  if(unit){
    result.attack={...basic,limit:{stat:'attack',op:'max',value:3}}
    result.tribe={...basic,tribe:'beast'}
  }
  return result
}

function action(ui:Controls,list:Step[],target:Aim,spell=true){
  const s=list[0]
  if('if' in s){
    ui.title('Если существо уже заморожено')
    action(ui,s.then,target)
    ui.title('Иначе')
    action(ui,s.else,target)
    return
  }
  ui.pick('Действие',spell&&target==='chosenUnit'?{damage:'Нанести урон',freeze:'Заморозить'}:{damage:'Нанести урон'},s.action,v=>{
    const scope='filter' in s&&s.filter?{filter:s.filter}:{}
    list[0]=v==='damage'?{action:'damage',target,amount:3,...scope}:{action:'freeze',target:'chosenUnit',...scope}
  })
  if(s.action==='damage')ui.number('Урон',s.amount,n=>s.amount=n)
  ui.animation(s,s.action)
}

function branches(ui:Controls,set:(s:Step)=>void,s:Branch,replace:()=>void,spell:boolean){
  ui.group('condition',()=>'Если '+conditionText(s.test),false,()=>{
    ui.note('Проверяются все условия до действия. Ограничения выбора задаются отдельно.')
    replace()
    filters(ui,s.test,s.target,()=>{},true)
  })
  ui.note(()=>branchHint(s.filter,s.test))
  for(const [label,steps] of [['Да',s.then],['Иначе',s.else]] as const){
    ui.group(label==='Да'?'branchThen':'branchElse',label,true,()=>action(ui,steps,s.target,spell))
  }
  ui.button('Поменять ветки местами',()=>{[s.then,s.else]=[s.else,s.then]})
  ui.pick('Убрать условие',{'':'Сохранить обе ветки',yes:'Оставить «Да»',no:'Оставить «Иначе»'},'',v=>{
    const single=(v==='yes'?s.then:s.else)[0]
    set(s.filter?{...single,filter:s.filter} as Step:single)
  })
}

export function spell(ui:Controls,steps:Step[]){
  const root=steps[0]
  ui.title('При розыгрыше')
  if(spellMode(ui,steps)){if('action' in root)ui.animation(root,root.action);return}
  if('if' in root&&root.if==='chosenFrozen'){
    if([...root.then,...root.else].some(s=>'if' in s)){
      action(ui,steps,'chosenUnit')
      return
    }
    steps[0]={...root,if:'matches',target:'chosenUnit',test:{side:'either',health:'any',frozen:true}}
  }
  aimedFields(ui,steps,0,true)
}

export function aimedFields(ui:Controls,steps:Step[],index:number,spell:boolean){
  const s=steps[index]
  if(!('target' in s)||s.target!=='chosenUnit'&&s.target!=='chosenCharacter')return
  const target=s.target,unit=target==='chosenUnit'
  const branch='if' in s?s:undefined
  const fixed=branch?[...branch.then,...branch.else].some(a=>'action' in a&&a.action==='freeze')||
    !!branch.test.tribe||branch.test.limit?.stat==='attack':'action' in s&&s.action==='freeze'
  if(spell||branch)ui.pick('Цель',fixed?{chosenUnit:'Существо'}:{chosenUnit:'Существо',chosenCharacter:'Персонаж, включая героя'},target,v=>{
    const to=v as Aim
    if('action' in s&&s.action==='damage')changeTarget(s,to)
    if(branch){
      for(const leaf of [...branch.then,...branch.else])if('action' in leaf&&leaf.action==='damage')leaf.target=to
      changeTarget(branch,to)
    }
  })
  if(fixed)ui.note('Для заморозки, проверки типа или атаки требуется существо.')
  filterFields(ui,s)
  const names:Record<string,string>={wounded:'Цель ранена',full:'Полное здоровье',frozen:'Цель заморожена',burning:'Цель горит',enemy:'Цель у противника',health:'Порог здоровья'}
  if(unit)Object.assign(names,{attack:'Порог атаки',tribe:'Тип существа'})
  const choose=()=>ui.pick(branch?'Заменить условие':'Условие',{'':branch?'Выбрать другое условие':'Без условия',...names},'',v=>{
    const test=presets(unit)[v]
    if(branch){branch.test=test;return}
    const base=structuredClone(s)
    if('filter' in base)delete base.filter
    const alt:Step='action' in base&&base.action==='damage'?{...base,amount:Math.min(99,base.amount+2)}:{action:'damage',target,amount:3}
    steps[index]={if:'matches',target,test,then:[alt],else:[base],...('filter' in s&&s.filter?{filter:s.filter}:{})}
  })
  if(branch)branches(ui,value=>steps[index]=value,branch,choose,spell)
  else {
    if(spell&&'action' in s&&s.action==='damage'){
      ui.pick('Условие по розыгрышам',{off:'Не проверять',...playFilters},s.previous?.filter??'off',value=>{
        if(value==='off')delete s.previous
        else s.previous={filter:value as PlayFilter,amount:s.previous?.amount??Math.min(99,s.amount+2)}
      })
      if(s.previous){
        const previous=s.previous
        ui.note('Учитываются только ваши предыдущие карты за этот ход. Текущее заклинание не считается.')
        ui.number('Обычный урон',s.amount,n=>s.amount=n)
        ui.number('Урон при выполнении условия',previous.amount,n=>previous.amount=n)
        ui.animation(s,s.action)
        return
      }
    }
    choose()
    if(spell)action(ui,steps,target)
  }
}
