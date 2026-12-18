export const controlLabel='Получить контроль'
export type Control=(
  | {target:'chosenUnit',limit:'any'|'belowHealth'|number,duration:'turn'|'board',ready:boolean}
  | {target:'randomEnemyUnit',preferWounded:boolean}
)&{action:'control',amount?:never}

export function validControl(s:Record<string,unknown>){
  if(s.target==='randomEnemyUnit')return Object.keys(s).length===3&&typeof s.preferWounded==='boolean'
  return Object.keys(s).length===5&&s.target==='chosenUnit'&&typeof s.ready==='boolean'&&
    (s.duration==='turn'||s.duration==='board')&&(s.limit==='any'||s.limit==='belowHealth'||
      typeof s.limit==='number'&&Number.isInteger(s.limit)&&s.limit>=0&&s.limit<=99)
}
export function controlText(s:Control){
  if(s.target==='randomEnemyUnit')return 'получите контроль над случайным вражеским существом'+
    (s.preferWounded?' (в первую очередь над раненым)':'')
  const limit=s.limit==='any'?'':s.limit==='belowHealth'?', чья атака меньше его здоровья':' с атакой не более '+s.limit
  return (s.duration==='turn'?'до конца хода ':'')+'получите контроль над вражеским существом'+limit+
    (s.ready?'. Оно может сразу атаковать':'')
}
