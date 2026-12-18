import {groupTargets,lifetimes,type GroupStats} from '../domain/effects/groupStats.ts'
import type {Trigger} from '../domain/effects/model.ts'
import {filterFields} from './targetFilters.ts'
import type {Controls} from './recipeControls.ts'

export function groupFields(ui:Controls,s:GroupStats,when:Trigger){
  if(when!=='play')ui.pick('Получатели',groupTargets,s.target,v=>{
    s.target=v as GroupStats['target']
    if(v==='neighbors'&&s.filter)s.filter.side='ally'
  })
  const {board,nextStart}=lifetimes
  ui.pick('Срок изменения',when==='turnEnd'?{board,nextStart}:lifetimes,s.duration,v=>s.duration=v as GroupStats['duration'])
  function stat(key:'attack'|'health',name:string,other:number){
    const value=s[key]
    const modes:Record<string,string>={up:'Увеличить',down:'Уменьшить'}
    if(other)modes.off='Не менять'
    ui.pick(name,modes,value>0?'up':value<0?'down':'off',v=>{
      s[key]=v==='off'?0:(v==='down'?-1:1)*(Math.abs(value)||1)
    })
    if(value)ui.number(key==='attack'?'Изменение атаки':'Изменение здоровья',Math.abs(value),n=>s[key]=value<0?-n:n)
  }
  stat('attack','Атака',s.health)
  stat('health','Здоровье группы',s.attack)
  ui.note(()=>s.health<0?'Максимум здоровья не опускается ниже 1 ОЗ. Снятие ослабления не лечит.':
    'Изменение получают только существа, подходящие в момент срабатывания.')
  filterFields(ui,s,true)
}
