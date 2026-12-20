export const flames={fireball:'Огненный шар',meteor:'Метеорит'}
export const arcs={bolt:'Молния',chain:'Цепная молния · звено',tempest:'Гроза · удар',judgment:'Кара небесная',spark:'Электрический разряд'}
export const boltVoices={dry:'A · Сухой треск',body:'B · Треск с низким ударом',double:'C · Двойной пробой'}
export const stormProfiles={balance:'Баланс',near:'Вблизи',far:'Вдали'}
export type MagicOptions={magicIntensity?:number,magicVolume?:number,boltVoice?:keyof typeof boltVoices,stormProfile?:keyof typeof stormProfiles}
type Layer={visual:string,sound:string,variant?:string}&MagicOptions
export const magicSchool=(s:string)=>s==='fire'||s==='lightning'
export function spellVariant(f:Layer,school=f.visual){
  if(school==='fire')return f.visual===school&&f.variant==='meteor'?'meteor':'fireball'
  if(school==='lightning')return f.visual===school&&f.variant?f.variant:'bolt'
}
export function percentIn(v:unknown,max=100):v is number{
  return typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=max
}
export function validMagicField(f:Layer,key:string,value:unknown){
  switch(key){
    case 'magicIntensity':return magicSchool(f.visual)&&percentIn(value,150)
    case 'magicVolume':return magicSchool(f.sound)&&percentIn(value)
    case 'boltVoice':return spellVariant(f,f.sound)==='bolt'&&typeof value==='string'&&Object.hasOwn(boltVoices,value)
    case 'stormProfile':return f.sound==='lightning'&&typeof value==='string'&&Object.hasOwn(stormProfiles,value)
    default:return false
  }
}
