export const visuals={fire:'Огненный шар',ice:'Ледяной снаряд',heal:'Лечение',
  lightning:'Молния',buff:'Усиление',debuff:'Ослабление',shield:'Щит',destroy:'Уничтожение',rattle:'Предсмертный хрип'}
export const tones={fire:'Удар огня',ice:'Удар льда',heal:'Перезвон',
  lightning:'Разряд молнии',buff:'Восходящий аккорд',debuff:'Нисходящий аккорд',shield:'Получение брони',destroy:'Звук гибели',rattle:'Эхо хрипа',off:'Без звука'}
export const families={damage:'Урон',freeze:'Заморозка',heal:'Лечение',buff:'Усиление',debuff:'Ослабление',
  shield:'Броня и защита',destroy:'Уничтожение',rattle:'Предсмертный хрип'}
export type Family=keyof typeof families
export const variants={
  fire:{fireball:'Огненный шар',meteor:'Метеорит'},
  ice:{shard:'Ледяной осколок',stream:'Поток инея',snow:'Поток снега'},
  lightning:{bolt:'Молния',chain:'Цепная молния · звено',tempest:'Гроза · удар',judgment:'Кара небесная',spark:'Электрический разряд'},
  buff:{buff:'Получение атаки',boost:'Усиление здоровья',guard:'Получение брони'},
  shield:{A:'Классика',B:'Стекло',C:'Магия'},
  destroy:{A:'Раскол',B:'Воронка',C:'Пепел'},
  rattle:{A:'Череп',B:'Надгробие',C:'Песочные часы'},
  heal:{},debuff:{}
}
export type ActionFx={variant?:string,visual:keyof typeof visuals,color:string,ms:number,sound:keyof typeof tones}
export type Decorated={fx?:ActionFx}
export type ActionDefaults=Partial<Record<Family,ActionFx>>
export function family(op:string,step?:Decorated):Family|undefined{
  switch(op){
    case 'death':return 'rattle'
    case 'destroy':return 'destroy'
    case 'armor':return 'shield'
    case 'groupStats':
      if(step&&'attack' in step&&'health' in step&&Number(step.attack||step.health)<0)return 'debuff'
      return 'buff'
    case 'health':return step&&'enemyWard' in step&&step.enemyWard?'shield':'buff'
    case 'attack':case 'growth':case 'healGrowth':case 'setAttack':return 'buff'
    case 'damage':case 'area':case 'armorVolley':case 'splash':return 'damage'
    case 'freeze':case 'freezeGroup':return 'freeze'
    case 'heal':case 'restore':case 'allies':case 'mend':return 'heal'
  }
}
export function preset(visual:ActionFx['visual']):ActionFx{
  return {visual,color:{fire:'#ff702b',ice:'#62dfff',heal:'#51efae',
    lightning:'#9cbcff',buff:'#81fa57',debuff:'#ff455e',shield:'#ffc952',destroy:'#ff5a24',rattle:'#bf86ff'}[visual],ms:visual==='heal'?900:700,sound:visual}
}
export function validActionFx(v:unknown):v is ActionFx{
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==('variant' in v?5:4))return false
  const f=v as ActionFx
  return typeof f.visual==='string'&&Object.hasOwn(visuals,f.visual)&&
    (!('variant' in f)||typeof f.variant==='string'&&Object.hasOwn(variants[f.visual],f.variant))&&typeof f.sound==='string'&&Object.hasOwn(tones,f.sound)&&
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
    const group=family(key,s)
    if(group&&defaults[group]&&!s.fx)s.fx={...defaults[group]}
  }
  for(const e of result.effects){
    if(e.when==='death')for(const step of e.steps)assign(step,'death')
    else visit(e.steps)
  }
  return result
}
