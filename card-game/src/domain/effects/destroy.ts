import {tribes} from '../abilityBuilder.ts'
import type {Filter} from './model.ts'
import {conditionText,restricted} from './filters.ts'

export const destroyTargets={chosenUnit:'Выбранное существо',randomUnit:'Случайное существо',allOthers:'Все подходящие существа'}
export type Destroy={action:'destroy',target:keyof typeof destroyTargets,filter?:Filter,amount?:never}

export function destroyText(s:Destroy,spell:boolean){
  const f=s.filter
  if(s.target==='allOthers'){
    const scope=f&&restricted(f)?' ('+conditionText(f)+')':''
    return 'уничтожьте все '+(spell?'':'остальные ')+'существа'+scope
  }
  const words=['уничтожьте']
  if(s.target==='randomUnit')words.push('случайное')
  if(f?.burning!==undefined)words.push(f.burning?'горящее':'негорящее')
  if(f?.frozen!==undefined)words.push(f.frozen?'замороженное':'незамороженное')
  if(f?.health==='wounded')words.push('раненое')
  if(f?.side==='ally')words.push('союзное')
  if(f?.side==='enemy')words.push('вражеское')
  words.push('существо')
  if(f?.tribe)words.push('типа «'+tribes[f.tribe]+'»')
  if(f?.health==='full')words.push('с полным здоровьем')
  if(f?.limit){
    const {stat,op,value}=f.limit
    words.push(f.health==='full'?'и':'с',stat==='attack'?'атакой':'запасом здоровья',String(value),op==='max'?'или меньше':'или больше')
  }
  return words.join(' ')
}
