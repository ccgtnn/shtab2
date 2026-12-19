export const summonNames={
  A:'Материализация',B:'Тяжёлое приземление',C:'Разлом',D:'Небесный удар',
  E:'Врата Бездны',F:'Перерождение',M:'Грозовое воплощение',G:'Падение фишки',
} as const
export type SummonChoice=keyof typeof summonNames|'off'
export type SummonProfile={visual?:SummonChoice,sound?:SummonChoice}
export function validSummon(value:unknown){
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(
    ([key,id])=>(key==='visual'||key==='sound')&&typeof id==='string'&&(id==='off'||Object.hasOwn(summonNames,id)))
}
