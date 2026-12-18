import type {Controls} from './recipeControls.ts'
import type {HitStep} from '../domain/effects/filters.ts'
import type {Filter} from '../domain/effects/model.ts'

export function changeTarget(s:HitStep,target:HitStep['target']){
  s.target=target
  if(target!=='chosenUnit'&&target!=='chosenCharacter')delete s.filter
  if(target==='chosenCharacter'&&s.filter?.limit?.stat==='attack'){
    delete s.filter.limit
    if(s.filter.side==='either'&&s.filter.health==='any')delete s.filter
  }
}

export function filterFields(ui:Controls,s:HitStep){
  ui.group('filters',s.filter?'Ограничения цели · активны':'Ограничения цели',!!s.filter,()=>filters(ui,s))
}

function filters(ui:Controls,s:HitStep){
  const f:Filter=s.filter??{side:'either',health:'any'}
  function save(){
    if(f.side==='either'&&f.health==='any'&&!f.limit)delete s.filter
    else s.filter=f
  }
  ui.pick('Сторона',{either:'Обе стороны',enemy:'Противник',ally:'Союзник'},f.side,v=>{
    f.side=v as Filter['side']
    save()
  })
  ui.pick('Здоровье',{any:'Любое',wounded:'Ниже максимума',full:'Полное здоровье'},f.health,v=>{
    f.health=v as Filter['health']
    save()
  })
  const limit=f.limit
  const stats:Record<string,string>={none:'Без порога',health:'Текущее здоровье'}
  if(s.target==='chosenUnit')stats.attack='Атака'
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
