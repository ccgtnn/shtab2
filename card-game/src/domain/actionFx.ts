export const visuals={fire:'Огненный шар',ice:'Ледяной снаряд',heal:'Лечение'}
export const tones={fire:'Вспышка',ice:'Звон льда',heal:'Перезвон',off:'Без звука'}
export const families={damage:'Урон',freeze:'Заморозка',heal:'Лечение'}
export type Family=keyof typeof families
export type ActionFx={visual:keyof typeof visuals,color:string,ms:number,sound:keyof typeof tones}
export type Decorated={fx?:ActionFx}
export type ActionDefaults=Partial<Record<Family,ActionFx>>
export function family(op:string):Family|undefined{
  switch(op){
    case 'damage':case 'area':case 'armorVolley':case 'splash':return 'damage'
    case 'freeze':case 'freezeGroup':return 'freeze'
    case 'heal':case 'restore':case 'allies':case 'mend':return 'heal'
  }
}
export function preset(visual:ActionFx['visual']):ActionFx{
  return {visual,color:{fire:'#ff702b',ice:'#62dfff',heal:'#51efae'}[visual],ms:visual==='heal'?900:700,sound:visual}
}
export function validActionFx(v:unknown):v is ActionFx{
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==4)return false
  const f=v as ActionFx
  return typeof f.visual==='string'&&Object.hasOwn(visuals,f.visual)&&typeof f.sound==='string'&&Object.hasOwn(tones,f.sound)&&
    typeof f.color==='string'&&/^#[0-9a-f]{6}$/i.test(f.color)&&Number.isInteger(f.ms)&&f.ms>=250&&f.ms<=1800
}
export function applyActionDefaults(recipe:import('./effects/model.ts').Recipe,defaults:ActionDefaults){
  const result:typeof recipe=JSON.parse(JSON.stringify(recipe))
  function visit(list:import('./effects/model.ts').Step[]){
    for(const s of list){
      if('if' in s){visit(s.then);visit(s.else);continue}
      if(s.action==='sequence'){
        for(const op of s.steps)assign(op,op.op)
      }else assign(s,s.action)
    }
  }
  function assign(s:Decorated,key:string){
    const group=family(key)
    if(group&&defaults[group]&&!s.fx)s.fx={...defaults[group]}
  }
  for(const e of result.effects)if(e.when!=='death')visit(e.steps)
  return result
}
