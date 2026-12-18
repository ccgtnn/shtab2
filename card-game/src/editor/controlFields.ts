import type {Control} from '../domain/effects/control.ts'
import type {Controls} from './recipeControls.ts'

export function controlFields(ui:Controls,s:Control){
  if(s.target==='randomEnemyUnit'){
    ui.pick('Случайная цель',{all:'Любое вражеское существо',wounded:'Сначала раненые'},s.preferWounded?'wounded':'all',v=>s.preferWounded=v==='wounded')
    ui.note('Если раненых нет, выбирается случайное вражеское существо. Захват постоянный.')
    return
  }
  ui.pick('Условие захвата',{any:'Любое вражеское существо',max:'Атака не выше порога',belowHealth:'Атака меньше текущих ОЗ'},
    typeof s.limit==='number'?'max':s.limit,v=>s.limit=v==='max'?3:v==='any'?'any':'belowHealth')
  if(typeof s.limit==='number')ui.number('Максимальная атака',s.limit,n=>s.limit=n,0)
  ui.pick('Срок контроля',{board:'Постоянно',turn:'До конца хода'},s.duration,v=>s.duration=v==='turn'?'turn':'board')
  ui.pick('Атака после захвата',{normal:'По правилам призыва',ready:'Разрешить сразу'},s.ready?'ready':'normal',v=>s.ready=v==='ready')
  ui.note('Захват сохраняет урон, усиления и заморозку. Боевой клич повторно не срабатывает.')
}
