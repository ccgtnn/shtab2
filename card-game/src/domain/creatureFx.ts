import {hues,placementStyles,placementFields} from './traitFx.ts'
export const hitStyles={A:'A · Арена',B:'B · Импульс',C:'C · Тяжёлый'}
export const reactionFields=[['reactionPower','Сила эффекта',0,100],['reactionShake','Встряска',0,100],
  ['reactionSpeed','Скорость',25,200]] as const
type Sliders<T extends readonly (readonly [string,string,number,number])[]>=Partial<Record<T[number][0],number>>
export type Placement=Sliders<typeof placementFields>&{placementStyle?:keyof typeof placementStyles,placementColor?:keyof typeof hues}
export type ReactionFx=Sliders<typeof reactionFields>&{hitStyle?:keyof typeof hitStyles,enabled?:boolean}
export function validCreatureFx(event:'placement'|'reactionFx',value:unknown){
  if(!value||typeof value!=='object'||Array.isArray(value))return false
  const fields=event==='placement'?placementFields:reactionFields
  return Object.entries(value).every(([key,v])=>{
    if(event==='reactionFx'&&key==='enabled')return typeof v==='boolean'
    if(typeof v==='string'){
      if(event==='reactionFx')return key==='hitStyle'&&Object.hasOwn(hitStyles,v)
      return key==='placementStyle'&&Object.hasOwn(placementStyles,v)||key==='placementColor'&&Object.hasOwn(hues,v)
    }
    return typeof v==='number'&&Number.isInteger(v)&&fields.some(([id,,min,max])=>id===key&&v>=min&&v<=max)
  })
}
