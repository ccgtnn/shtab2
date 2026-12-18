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

export function filterFields(ui:Controls,s:Subject,separateSide=false){
  const side=s.filter?.side??'either'
  if(separateSide&&s.target!=='neighbors')sideField(ui,side,v=>{
    const f:Filter={health:'any',...s.filter,side:v}
    if(restricted(f))s.filter=f
    else delete s.filter
  })
  const active=s.filter&&(!separateSide||restricted({...s.filter,side:'either'}))
  ui.group('filters',active?'Ограничения цели · активны':'Ограничения цели',!!active,()=>{
    ui.note('Все выбранные ограничения должны выполняться одновременно.')
    const f:Filter=s.filter??{side:'either',health:'any'}
    filters(ui,f,s.target,()=>{
      if(restricted(f))s.filter=f
      else delete s.filter
    },false,separateSide)
    if(active)ui.button('Сбросить ограничения',()=>{
      if(separateSide&&side!=='either')s.filter={side,health:'any'}
      else delete s.filter
    })
  })
}

function sideField(ui:Controls,side:Filter['side'],set:(side:Filter['side'])=>void,either=true){
  ui.pick('Сторона',{...(either?{either:'Обе стороны'}:{}),enemy:'Противник',ally:'Союзник'},side,v=>set(v as Filter['side']))
}

export function filters(ui:Controls,f:Filter,target:string,save:()=>void,required=false,separateSide=false){
  // A branch must retain at least one criterion. The last one can be replaced via the preset selector.
  const optional=(key:keyof Filter)=>!required||restricted({...f,[key]:key==='side'?'either':key==='health'?'any':undefined})
  if(!separateSide&&!fixedEnemy(target))sideField(ui,f.side,v=>{f.side=v;save()},optional('side'))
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
