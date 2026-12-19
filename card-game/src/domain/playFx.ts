export const motions={drop:'Падение фишки',nova:'Вспышка',vortex:'Вихрь',seal:'Печать',off:'Без анимации'}
export const tints={ice:'Лёд',ember:'Пламя',arcane:'Арканум',sun:'Солнце',jade:'Изумруд'}
export const sounds={knock:'Стук фишки',rise:'Восхождение',absorb:'Поглощение',mist:'Воронка',burn:'Пепел',off:'Без звука'}
export const anchors={hero:'Свой герой',unit:'Сыгранное существо',target:'Выбранная цель',enemy:'Герой соперника'}
export const durations=[400,600,900]
export const maxSteps=4
export type PlayStep={from?:keyof typeof anchors,to?:keyof typeof anchors,motion:keyof typeof motions,tint:keyof typeof tints,sound:keyof typeof sounds,ms:number}
export function validPlayFx(value:unknown){
  return Array.isArray(value)&&value.length>0&&value.length<=maxSteps&&value.every(s=>
    s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).every(k=>['motion','tint','sound','ms','from','to'].includes(k))&&
    ['from','to'].every(k=>!Object.hasOwn(s,k)||typeof s[k]==='string'&&Object.hasOwn(anchors,s[k]))&&durations.includes(s.ms)&&
    typeof s.motion==='string'&&Object.hasOwn(motions,s.motion)&&typeof s.tint==='string'&&Object.hasOwn(tints,s.tint)&&
    typeof s.sound==='string'&&Object.hasOwn(sounds,s.sound))
}
