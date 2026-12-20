import {shields,windStyles,validTraitOption,type TraitOptions} from './traitFx.ts'
import {chains,endings} from './combatFx.ts'
export const cloakStyles={A:'Туман',B:'Силуэт',C:'Искажение',D:'Живой туман'}
export const visuals={taunt:'Провокация',windfury:'Неистовство ветра',cloak:'Маскировка',fire:'Огненный шар',burn:'Горение',silence:'Безмолвие',ice:'Ледяной снаряд',freeze:'Заморозка',heal:'Лечение',
  lightning:'Молния',buff:'Усиление',debuff:'Ослабление',shield:'Щит',barrier:'Рунический барьер',destroy:'Уничтожение',rattle:'Предсмертный хрип'}
export const tones={fire:'Удар огня',ice:'Удар льда',heal:'Перезвон',
  lightning:'Разряд молнии',buff:'Восходящий аккорд',debuff:'Нисходящий аккорд',shield:'Получение брони',destroy:'Звук гибели',rattle:'Эхо хрипа',off:'Без звука'}
export const families={secret:'Раскрытие секрета',silence:'Немота и урон',burn:'Наложение горения',damage:'Урон',freeze:'Заморозка',heal:'Лечение',buff:'Усиление',debuff:'Ослабление',
  shield:'Броня и защита',destroy:'Уничтожение',rattle:'Предсмертный хрип'}
export type Family=keyof typeof families
export const variants={
  taunt:shields,windfury:windStyles,cloak:cloakStyles,
  silence:chains,
  freeze:{shell:'Ледяная корка',wave:'Ледяная волна',blizzard:'Метель',volley:'Ледяной залп'},
  burn:{veil:'Завеса',embers:'Угли',crown:'Венец'},
  fire:{fireball:'Огненный шар',meteor:'Метеорит'},
  ice:{shard:'Ледяной осколок',stream:'Поток инея',snow:'Поток снега'},
  lightning:{bolt:'Молния',chain:'Цепная молния · звено',tempest:'Гроза · удар',judgment:'Кара небесная',spark:'Электрический разряд'},
  buff:{buff:'Получение атаки',boost:'Усиление здоровья',guard:'Получение брони'},
  shield:{A:'Классика',B:'Стекло',C:'Магия'},
  destroy:endings,
  rattle:{A:'Череп',B:'Надгробие',C:'Песочные часы'},
  barrier:{},heal:{},debuff:{}
}
export type LayerFx=TraitOptions & {
  variant?:string,visual:keyof typeof visuals,color:string,ms:number,sound:keyof typeof tones
  cloakPower?:number,cloakSpeed?:number,transparency?:number
  barrierPower?:number,barrierSpeed?:number,guardVoice?:'A'|'B'|'C'
}
export type ActionFx=LayerFx&{
  extra?:{at:'start'|'impact',effect:LayerFx}
  spread?:{mode:'wave'|'chain',ms:number}
}
export type Decorated={fx?:ActionFx}
export type ActionDefaults=Partial<Record<Family,ActionFx>>
export function family(op:string,step?:Decorated):Family|undefined{
  switch(op){
    case 'secret':return 'secret'
    case 'silence':return 'silence'
    case 'burn':return 'burn'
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
  const sound=visual==='taunt'||visual==='windfury'||visual==='cloak'?'off':visual==='barrier'?'shield':visual==='burn'?'fire':visual==='silence'?'debuff':visual==='freeze'?'ice':visual
  return {visual,color:{taunt:'#aac2d9',windfury:'#94ffff',cloak:'#b3d3e8',barrier:'#9563ff',freeze:'#8bdeff',silence:'#a962ff',burn:'#ff6409',fire:'#ff702b',ice:'#62dfff',heal:'#51efae',
    lightning:'#9cbcff',buff:'#81fa57',debuff:'#ff455e',shield:'#ffc952',destroy:'#ff5a24',rattle:'#bf86ff'}[visual],ms:visual==='heal'?900:700,sound}
}
function validLayer(v:unknown):v is LayerFx{
  if(!v||typeof v!=='object'||Array.isArray(v))return false
  const f=v as LayerFx
  if(!Object.keys(f).every(k=>['visual','color','ms','sound','variant','cloakPower','cloakSpeed','transparency','barrierPower','barrierSpeed','guardVoice'].includes(k)||validTraitOption(f.visual,k,Reflect.get(f,k))))return false
  for(const key of ['barrierPower','barrierSpeed','cloakPower','cloakSpeed','transparency'] as const){
    if(!(key in f))continue
    const n=f[key]
    const visual=key.startsWith('barrier')?'barrier':'cloak'
    if(f.visual!==visual||typeof n!=='number'||!Number.isInteger(n)||n<0||n>(key.endsWith('Speed')?200:100))return false
  }
  if('guardVoice' in f&&(f.sound!=='shield'||typeof f.guardVoice!=='string'||!['A','B','C'].includes(f.guardVoice)))return false
  return typeof f.visual==='string'&&Object.hasOwn(visuals,f.visual)&&
    (!('variant' in f)||typeof f.variant==='string'&&Object.hasOwn(variants[f.visual],f.variant))&&typeof f.sound==='string'&&Object.hasOwn(tones,f.sound)&&
    typeof f.color==='string'&&/^#[0-9a-f]{6}$/i.test(f.color)&&Number.isInteger(f.ms)&&f.ms>=250&&f.ms<=1800
}
export function validActionFx(v:unknown):v is ActionFx{
  if(!v||typeof v!=='object'||Array.isArray(v))return false
  const {extra,spread,...layer}=v as ActionFx
  if('extra' in v&&(!extra||typeof extra!=='object'||Array.isArray(extra)||Object.keys(extra).length!==2||
    !['start','impact'].includes(extra.at)||!validLayer(extra.effect)))return false
  if('spread' in v&&(!spread||typeof spread!=='object'||Array.isArray(spread)||Object.keys(spread).length!==2||
    !['wave','chain'].includes(spread.mode)||!Number.isInteger(spread.ms)||
    spread.ms<(spread.mode==='chain'?250:50)||spread.ms>(spread.mode==='chain'?800:500)))return false
  return validLayer(layer)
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
    if(group&&defaults[group]&&!s.fx)s.fx=JSON.parse(JSON.stringify(defaults[group]))
  }
  for(const e of result.effects){
    if(e.when==='death')for(const step of e.steps)assign(step,'death')
    else visit(e.steps)
  }
  return result
}
