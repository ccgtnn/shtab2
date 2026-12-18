export const frostLabel='Массовая заморозка'
export const frostScopes={units:'Вражеские существа',enemies:'Все противники, включая героя'}
export type FrostGroup={action:'freezeGroup',target:'free',scope:keyof typeof frostScopes,limit?:number,frozenDamage?:number,amount?:never}
export function newFrost():FrostGroup{
  return {action:'freezeGroup',target:'free',scope:'units'}
}

export function validFrost(s:Record<string,unknown>){
  const positive=(n:unknown,max:number)=>typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=max
  return s.target==='free'&&typeof s.scope==='string'&&Object.hasOwn(frostScopes,s.scope)&&
    Object.keys(s).every(k=>['action','target','scope','limit','frozenDamage'].includes(k))&&
    (!('limit' in s)||positive(s.limit,s.scope==='units'?7:8))&&
    (!('frozenDamage' in s)||positive(s.frozenDamage,99))
}

export function frostText(s:FrostGroup,bonus:number){
  const units=s.scope==='units'
  const all=units?'всех вражеских существ':'всех противников, включая героя'
  const random=units?'случайных вражеских существ':'случайных противников'
  const one=units?'случайное вражеское существо':'случайного противника'
  const targets=!s.limit?all:s.limit===1?one:'до '+s.limit+' '+random
  return 'заморозьте '+targets+(s.frozenDamage?'. Тем, кто уже был заморожен, нанесите '+(s.frozenDamage+bonus)+' урона':'')
}
