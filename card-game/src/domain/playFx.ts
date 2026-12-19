export const motions={nova:'Вспышка',vortex:'Вихрь',seal:'Печать',off:'Без анимации'}
export const tints={ice:'Лёд',ember:'Пламя',arcane:'Арканум',sun:'Солнце',jade:'Изумруд'}
export const sounds={rise:'Восхождение',absorb:'Поглощение',mist:'Воронка',burn:'Пепел',off:'Без звука'}
export const durations=[400,600,900]
export const maxSteps=4
export type PlayStep={motion:keyof typeof motions,tint:keyof typeof tints,sound:keyof typeof sounds,ms:number}
export function validPlayFx(value:unknown){
  return Array.isArray(value)&&value.length>0&&value.length<=maxSteps&&value.every(s=>
    s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).length===4&&durations.includes(s.ms)&&
    typeof s.motion==='string'&&Object.hasOwn(motions,s.motion)&&typeof s.tint==='string'&&Object.hasOwn(tints,s.tint)&&
    typeof s.sound==='string'&&Object.hasOwn(sounds,s.sound))
}
