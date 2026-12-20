export const schools={wave:'Ледяная волна',blizzard:'Метель',volley:'Ледяной залп'}
export type School=keyof typeof schools
export const isFrost=(kind:string):kind is School=>typeof kind==='string'&&Object.hasOwn(schools,kind)
export const iceFields=[
  ['iceIntensity','Интенсивность льда',0,150],
  ['iceDensity','Плотность частиц',10,150],
  ['iceVolume','Громкость льда',0,100]
] as const
export type IceOptions=Partial<Record<typeof iceFields[number][0],number>>
type Layer={visual:string,variant?:string,sound:string}&IceOptions
export function iceVariant(layer:Layer){
  if(layer.visual==='ice')return layer.variant??'shard'
  if(layer.visual==='freeze'&&layer.variant&&isFrost(layer.variant))return layer.variant
}
export const pairedIce=(layer:Layer)=>layer.sound==='ice'&&!!iceVariant(layer)
export function iceControl(layer:Layer,key:keyof IceOptions){
  const variant=iceVariant(layer)
  return !!variant&&(key!=='iceDensity'||isFrost(variant))&&(key!=='iceVolume'||layer.sound==='ice')
}
export function validIceField(layer:Layer,key:string,value:unknown){
  return typeof value==='number'&&Number.isInteger(value)&&iceFields.some(([id,,min,max])=>
    key===id&&iceControl(layer,id)&&value>=min&&value<=max)
}
export function clearIce(layer:Layer){
  for(const [key] of iceFields)delete layer[key]
}
