import {validStrike,type StrikeOptions} from './strikeFx.ts'
import {flames,arcs,validMagicField,type MagicOptions} from './magicFx.ts'
import {schools,validIceField,type IceOptions} from './iceFx.ts'
import {placementStyles,sphereStyles,bleedStyles,rattleIcons,lifeIcons,rebirthIcons,auraStyles,poisonEffects,poisonIcons,shields,windStyles,validTraitOption,type TraitOptions} from './traitFx.ts'
import {chains,endings,weights,tones as materials} from './combatFx.ts'
export const cloakStyles={A:'Туман',B:'Силуэт',C:'Искажение',D:'Живой туман'}
export const visuals={strike:'Удар',
  bleed:'Капля крови',rattleMark:'Знак предсмертного хрипа',
  lifestealMark:'Знак похищения жизни',lifesteal:'Поток жизни',rebirthMark:'Знак перерождения',rebirth:'Огонь перерождения',
  placement:'При размещении',aura:'Аура',poisonMark:'Знак яда',poison:'Срабатывание яда',
  taunt:'Провокация',windfury:'Неистовство ветра',cloak:'Маскировка',fire:'Огненный шар',burn:'Горение',silence:'Безмолвие',ice:'Ледяной снаряд',freeze:'Заморозка',heal:'Лечение',
  lightning:'Молния',buff:'Усиление',debuff:'Ослабление',shield:'Щит',barrier:'Рунический барьер',destroy:'Уничтожение',rattle:'Предсмертный хрип'}
export const tones={strike:'Удар по материалу',fire:'Удар огня',ice:'Удар льда',heal:'Перезвон',
  lightning:'Разряд молнии',buff:'Восходящий аккорд',debuff:'Нисходящий аккорд',shield:'Получение брони',fracture:'Разрушение брони',absorb:'Поглощение бронёй',pierce:'Пробитие брони',destroy:'Звук гибели',rattle:'Эхо хрипа',off:'Без звука'}
export const armorSound=(s:string)=>s==='shield'||s==='fracture'||s==='absorb'||s==='pierce'
export const families={secret:'Раскрытие секрета',silence:'Немота и урон',burn:'Наложение горения',damage:'Урон',freeze:'Заморозка',heal:'Лечение',buff:'Усиление',debuff:'Ослабление',
  shield:'Броня и защита',destroy:'Уничтожение',rattle:'Предсмертный хрип'}
export type Family=keyof typeof families
export const variants={strike:weights,
  lifestealMark:lifeIcons,lifesteal:{},rebirthMark:rebirthIcons,rebirth:{},
  placement:placementStyles,aura:auraStyles,poisonMark:poisonIcons,poison:poisonEffects,
  taunt:shields,windfury:windStyles,cloak:cloakStyles,
  silence:chains,
  freeze:{shell:'Ледяная корка',...schools},
  burn:{veil:'Завеса',embers:'Угли',crown:'Венец'},
  fire:flames,
  ice:{shard:'Ледяной осколок',stream:'Поток инея',snow:'Поток снега'},
  lightning:arcs,
  buff:{buff:'Получение атаки',boost:'Усиление здоровья',guard:'Получение брони'},
  shield:sphereStyles,
  destroy:endings,
  bleed:bleedStyles,rattleMark:rattleIcons,rattle:rattleIcons,
  barrier:{},heal:{},debuff:{}
}
export type LayerFx=StrikeOptions & MagicOptions & IceOptions & TraitOptions & {
  variant?:string,visual:keyof typeof visuals,color:string,ms:number,sound:keyof typeof tones
  armorVolume?:number
  breakVoice?:'A'|'B'|'C'
  guardVoice?:'A'|'B'|'C'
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
const soundFor:Record<LayerFx['visual'],LayerFx['sound']>={
  strike:'strike',bleed:'off',rattleMark:'off',lifestealMark:'off',lifesteal:'off',rebirthMark:'off',rebirth:'off',
  placement:'off',aura:'off',poison:'off',poisonMark:'off',taunt:'off',windfury:'off',cloak:'off',
  barrier:'shield',burn:'fire',silence:'debuff',freeze:'ice',fire:'fire',ice:'ice',heal:'heal',
  lightning:'lightning',buff:'buff',debuff:'debuff',shield:'shield',destroy:'destroy',rattle:'rattle'
}
export function preset(visual:ActionFx['visual']):ActionFx{
  const sound=soundFor[visual]
  return {visual,color:{strike:'#9bfff4',bleed:'#e60b2b',rattleMark:'#fff4d7',lifestealMark:'#ffa6d5',lifesteal:'#ffa6d5',rebirthMark:'#94ffff',rebirth:'#ff6316',
    placement:'#ffdf82',aura:'#68ffca',poison:'#bcff64',poisonMark:'#bcff64',taunt:'#aac2d9',windfury:'#94ffff',cloak:'#b3d3e8',barrier:'#9563ff',freeze:'#8bdeff',silence:'#a962ff',burn:'#ff6409',fire:'#ff702b',ice:'#62dfff',heal:'#51efae',
    lightning:'#9cbcff',buff:'#81fa57',debuff:'#ff455e',shield:'#ffc952',destroy:'#ff5a24',rattle:'#bf86ff'}[visual],ms:visual==='strike'?230:visual==='heal'?900:700,sound}
}
function validLayer(v:unknown):v is LayerFx{
  if(!v||typeof v!=='object'||Array.isArray(v))return false
  const f=v as LayerFx
  if(typeof f.visual!=='string'||!Object.hasOwn(visuals,f.visual))return false
  const standard=['visual','color','ms','sound','variant','guardVoice','breakVoice','armorVolume']
  for(const [key,value] of Object.entries(f)){
    if(key==='strike'&&f.visual==='strike'&&validStrike(value))continue
    if(key==='strikeVoice'&&f.sound==='strike'&&typeof value==='string'&&Object.hasOwn(materials,value))continue
    if(!standard.includes(key)&&!validMagicField(f,key,value)&&!validIceField(f,key,value)&&!validTraitOption(f.visual,key,value,f.variant))return false
  }
  if('armorVolume' in f&&(!armorSound(f.sound)||typeof f.armorVolume!=='number'||!Number.isInteger(f.armorVolume)||f.armorVolume<0||f.armorVolume>100))return false
  if('breakVoice' in f&&((f.sound!=='fracture'&&f.sound!=='pierce')||typeof f.breakVoice!=='string'||!['A','B','C'].includes(f.breakVoice)))return false
  if('guardVoice' in f&&(f.sound!=='shield'||typeof f.guardVoice!=='string'||!['A','B','C'].includes(f.guardVoice)))return false
  return (!('variant' in f)||typeof f.variant==='string'&&Object.hasOwn(variants[f.visual],f.variant))&&typeof f.sound==='string'&&Object.hasOwn(tones,f.sound)&&
    typeof f.color==='string'&&/^#[0-9a-f]{6}$/i.test(f.color)&&Number.isInteger(f.ms)&&f.ms>=(f.visual==='strike'?100:250)&&f.ms<=1800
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
export function applyActionDefaults(recipe:import('./effects/model.ts').Recipe,defaults:ActionDefaults,resolve?:(fx:ActionFx)=>ActionFx){
  // With no shared settings most cards can keep their original recipe.
  let scan=!!resolve&&!Object.keys(defaults).length,needed=false
  function visit(list:import('./effects/model.ts').Step[]){
    for(const s of list){
      if('if' in s){visit(s.then);visit(s.else);continue}
      if(s.action==='sequence'){
        for(const op of s.steps)assign(op,op.op)
      }else assign(s,s.action)
    }
  }
  function assign(s:Decorated,key:string){
    if(scan){
      if(s.fx?.visual==='strike'||s.fx?.extra?.effect.visual==='strike')needed=true
      return
    }
    const group=family(key,s)
    if(group&&defaults[group]&&!s.fx)s.fx=JSON.parse(JSON.stringify(defaults[group]))
    if(s.fx&&resolve)s.fx=resolve(s.fx)
  }
  function walk(input:typeof recipe){
    for(const e of input.effects){
      if(e.when==='death')for(const step of e.steps)assign(step,'death')
      else visit(e.steps)
    }
  }
  if(scan){
    walk(recipe)
    if(!needed)return recipe
    scan=false
  }
  const result:typeof recipe=JSON.parse(JSON.stringify(recipe))
  walk(result)
  return result
}
