import {tribes} from '../domain/abilityBuilder.ts'
import {restricted,unitOnly,fixedEnemy} from '../domain/effects/filters.ts'
import type {Filter} from '../domain/effects/model.ts'
import type {Controls} from './recipeControls.ts'

type Subject={target:string,filter?:Filter}
export function changeTarget<T extends Subject>(s:T,target:T['target']){
  s.target=target
  const f=s.filter
  if(!f)return
  if(fixedEnemy(target))f.side='either'
  if(!unitOnly(target)){
    delete f.tribe
    if(f.limit?.stat==='attack')delete f.limit
  }
  if(!restricted(f))delete s.filter
}

export function filterFields(ui:Controls,s:Subject){
  ui.group('filters',s.filter?'Ограничения цели · активны':'Ограничения цели',!!s.filter,()=>{
    ui.note('Все выбранные ограничения должны выполняться одновременно.')
    const f:Filter=s.filter??{side:'either',health:'any'}
    filters(ui,f,s.target,()=>{
      if(restricted(f))s.filter=f
      else delete s.filter
    })
    if(s.filter)ui.button('Сбросить ограничения',()=>delete s.filter)
  })
}

export function filters(ui:Controls,f:Filter,target:string,save:()=>void,required=false){
  // A branch must retain at least one criterion. The last one can be replaced via the preset selector.
  const optional=(key:keyof Filter)=>!required||restricted({...f,[key]:key==='side'?'either':key==='health'?'any':undefined})
  if(!fixedEnemy(target))ui.pick('Сторона',{...(optional('side')?{either:'Обе стороны'}:{}),enemy:'Противник',ally:'Союзник'},f.side,v=>{
    f.side=v as Filter['side']
    save()
  })
  ui.pick('Здоровье',{...(optional('health')?{any:'Любое'}:{}),wounded:'Ниже максимума',full:'Полное здоровье'},f.health,v=>{
    f.health=v as Filter['health']
    save()
  })
  function status(key:'burning'|'frozen',label:string,yes:string,no:string){
    ui.pick(label,{...(optional(key)?{any:'Неважно'}:{}),yes,no},
      f[key]===undefined?'any':f[key]?'yes':'no',v=>{
        if(v==='any')delete f[key]
        else f[key]=v==='yes'
        save()
      })
  }
  status('burning','Горение','Горит','Не горит')
  status('frozen','Заморозка','Заморожена','Не заморожена')
  if(unitOnly(target))ui.pick('Тип существа',{...(optional('tribe')?{any:'Любой'}:{}),...tribes},f.tribe??'any',v=>{
    if(v==='any')delete f.tribe
    else f.tribe=v as Filter['tribe']
    save()
  })
  const limit=f.limit
  const stats:Record<string,string>={...(optional('limit')?{none:'Без порога'}:{}),health:'Текущее здоровье'}
  if(unitOnly(target))stats.attack='Атака'
  ui.pick('Порог',stats,limit?.stat??'none',v=>{
    if(v==='none')delete f.limit
    else f.limit={stat:v==='attack'?'attack':'health',op:limit?.op??'min',value:limit?.value??5}
    save()
  })
  if(limit){
    ui.pick('Сравнение',{min:'Не меньше',max:'Не больше'},limit.op,v=>limit.op=v==='min'?'min':'max')
    ui.number('Значение',limit.value,n=>limit.value=n)
  }
}
