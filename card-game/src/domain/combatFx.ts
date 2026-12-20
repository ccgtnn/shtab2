export const chains={A:'Крест',B:'Печать',C:'Оковы'}
export const weights={medium:'Средний',light:'Лёгкий',heavy:'Тяжёлый'}
const sandbox={break:'Разрушение',burn:'Испепеление',mist:'Растворение',void:'Сингулярность',
  rise:'Вознесение',rift:'Разлом',ice:'Ледяной плен',blood:'Кровавый туман',storm:'Электрический распад',shadow:'Пожирание тенью'}
export const endings={A:'Раскол',B:'Воронка',C:'Пепел',...sandbox}
export type Ending=keyof typeof endings
export function ending(value:string|undefined,fallback:Ending):Ending{
  return value&&Object.hasOwn(endings,value)?value as Ending:fallback
}
export function pairedVoice(style:Ending){
  return style==='A'?'break':style==='B'?'mist':style==='C'?'burn':style
}
export const tones={flesh:'Плоть',metal:'Металл',stone:'Камень',shield:'Силовой щит'}
export const voices={...sandbox,break:'Раскол',mist:'Воронка',burn:'Пепел'}
type Fx<V,S>={visual?:keyof V|'off',sound?:keyof S|'off'}
export const materialNames={flesh:'Плоть',metal:'Металл',stone:'Камень',energy:'Энергия'} as const
export type BodyMaterial=keyof typeof materialNames
export type DeathFx=Fx<typeof endings,typeof voices>
export function validCombatFx(key:'strikeFx'|'deathFx',value:unknown){
  const visual=key==='strikeFx'?weights:endings
  const sound=key==='strikeFx'?tones:voices
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(
    ([k,v])=>(k==='visual'||k==='sound')&&typeof v==='string'&&(v==='off'||Object.hasOwn(k==='visual'?visual:sound,v)))
}
