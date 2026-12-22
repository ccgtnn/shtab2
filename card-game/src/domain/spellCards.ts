import type {CardSpell} from './cards.ts'

// Arena balance is independent of the effects laboratory.
const baseDamage:Record<CardSpell,number>={
  silence:1,bolt:3,judgment:5,tempest:2,fireball:4,spark:1,chain:2,meteor:6
}
export function spellDamage(kind:CardSpell,bonus:number,base=baseDamage[kind]){
  return base+bonus
}
export function spellText(kind:CardSpell,bonus:number,base=baseDamage[kind]){
  const value=spellDamage(kind,bonus,base)+' ед. урона'
  const extra=bonus?' (+'+bonus+' от отрядов)':''
  switch(kind){
    case 'silence':return bonus?'Немота, затем '+base+' ед. урона. Бонус других отрядов сохраняется. Сейчас до '+spellDamage(kind,bonus,base)+' ед.':'Накладывает немоту на выбранное существо, затем наносит ему '+base+' ед. урона.'
    case 'meteor':return 'Наносит '+value+' выбранному вражескому отряду'+extra+'.'
    case 'tempest':return 'Наносит '+value+' каждому вражескому отряду'+extra+'.'
    case 'chain':return 'Наносит по '+value+' цели и ещё максимум 4 случайным врагам'+extra+'.'
    default:return 'Наносит '+value+' выбранному врагу'+extra+'.'
  }
}
function sample<K extends CardSpell>(spell:K,name:string,cost:number){
  return {spell,name,cost,description:spellText(spell,0)}
}
export const samples={
  silence:sample('silence','Шок грибницы',1),
  bolt:sample('bolt','Молния',3),
  judgment:sample('judgment','Кара небесная',5),
  tempest:sample('tempest','Гроза',6),
  fireball:sample('fireball','Огненная сфера',4),
  spark:sample('spark','Разряд',1),
  chain:sample('chain','Цепная молния',6),
  meteor:sample('meteor','Метеорит',6),
} as const
