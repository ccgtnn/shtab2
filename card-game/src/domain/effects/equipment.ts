import type {Recipe} from './model.ts'

export const weaponRules={trophy:'Первое убийство по Метке → прочность',inspire:'После атаки → усилить случайного союзника',kill:'Убийство → атака героя',excess:'Избыточный урон → броня'}
export const unitRules={armed:'Пока герой вооружён',rally:'После атаки героя',repair:'Восстановить прочность',sabotage:'Повредить оружие соперника',scrap:'При поломке любого оружия'}
export type GearRule={kind:keyof typeof weaponRules|keyof typeof unitRules,amount:number}
export function validEquipment(value:unknown):value is GearRule[]{
  return Array.isArray(value)&&value.length>0&&value.length<=6&&value.every(s=>
    s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===2&&
    typeof s.kind==='string'&&(Object.hasOwn(unitRules,s.kind)||Object.hasOwn(weaponRules,s.kind))&&
    Number.isInteger(s.amount)&&s.amount>0&&s.amount<=99)
}
export function gearRules(recipe?:Recipe){
  return recipe?.version===3?recipe.equipment??[]:[]
}
export function gearText({kind,amount:n}:GearRule){
  switch(kind){
    case 'trophy':return 'Первое убийство отмеченного существа этим оружием восстанавливает '+n+' прочности до поломки.'
    case 'inspire':return 'После атаки вашего героя дайте случайному союзному существу +'+n+'/+'+n+'.'
    case 'kill':return 'Убив существо этим оружием, герой получает +'+n+' к атаке до конца вашего следующего хода.'
    case 'excess':return 'За каждую единицу избыточного урона по существу герой получает '+n+' ед. брони.'
    case 'armed':return '+'+n+' к атаке, пока ваш герой вооружён.'
    case 'rally':return 'После атаки вашего героя все ваши существа получают +'+n+' к атаке до конца хода.'
    case 'repair':return 'Боевой клич: восстанавливает '+n+' ед. прочности вашего оружия.'
    case 'sabotage':return 'Боевой клич: уменьшает прочность оружия соперника на '+n+'.'
    case 'scrap':return 'После разрушения любого оружия получает +'+n+'/+'+n+'.'
  }
}
