import {tones} from './combatFx.ts'
import {maxParticles,type presets} from '../animation/presets.ts'
import type {RouteOptions} from '../animation/route.ts'

export const strikeFields=[
  ['windup','Замах',40,240,5,' мс'],['dash','Рывок',60,260,5,' мс'],
  ['stop','Пауза контакта',0,120,5,' мс'],['recoil','Отдача',0,.8,.01,''],
  ['shake','Встряска',0,8,.1,' px'],['sparks','Частицы удара',0,maxParticles,1,''],
] as const
export const routeFields=[
  ['bend','Выраженность дуги',0,150,5,'%'],['lean','Наклон существа',0,150,5,'%'],
  ['trail','Интенсивность следа',0,150,5,'%'],
] as const
export const modes={straight:'Прямая',arc:'Дуговая',guide:'По стрелке'}
export const bodies={auto:'По цели',...tones}
export type StrikeProfile=Partial<Pick<typeof presets.medium,typeof strikeFields[number][0]> & Omit<RouteOptions,'color'>> & {material?:keyof typeof bodies}
export type StrikeOptions={strike?:StrikeProfile,strikeVoice?:keyof typeof tones}
export function validStrike(value:unknown):value is StrikeProfile{
  if(!value||typeof value!=='object'||Array.isArray(value))return false
  return Object.entries(value).every(([key,v])=>{
    if(key==='material'||key==='mode')return typeof v==='string'&&Object.hasOwn(key==='mode'?modes:bodies,v)
    const field=[...strikeFields,...routeFields].find(([name])=>key===name)
    if(!field||typeof v!=='number')return false
    const [,,min,max,step]=field
    return v>=min&&v<=max&&Math.abs(v/step-Math.round(v/step))<1e-7
  })
}
