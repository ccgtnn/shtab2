import {cardType} from './lettering.ts'
import {deltaText} from '../domain/effects/groupStats.ts'
import {presenceText} from '../domain/effects/filters.ts'
import {activeAuras} from '../domain/auras.ts'
import {auraText} from '../domain/effects/auraText.ts'
import {describe} from '../domain/effects/runtime.ts'
import type {Card,RattleAction} from '../domain/cards.ts'
import type {CreatureState} from '../domain/creatureStates.ts'

function rattleAction(r:RattleAction):string{
  if(typeof r==='number')return 'нанесите '+r+' урона герою противника'
  if(r.kind==='deckSummon')return describe({action:'create',target:'free',deck:true,zone:'board',amount:r.count})
  if(r.kind==='returnSelf')return 'верните его в руку игрока, который управлял им перед гибелью'
  if(r.kind==='conditional'){
    return presenceText(r.test)+', '+r.actions.map(rattleAction).join(', затем ')
  }
  if(r.kind==='control'||r.kind==='copyCards'||r.kind==='resurrect'||r.kind==='draw'||r.kind==='hero')return describe(r.step)
  if(r.kind==='random')return 'нанесите '+r.damage+' урона случайному противнику'
  if(r.step)return describe(r.step)
  const {card,count}=r
  return 'призовите '+(count>1?count+' × ':'')+'«'+card.name+'» '+
    card.attack+'/'+card.health+(card.abilities?.taunt?' с Провокацией':'')
}
function rattleText(r:CreatureState['rattle']){
  if(!r)return ''
  if(typeof r==='number')return 'Предсмертный хрип наносит '+r+' урона герою противника.'
  const actions=r.kind==='sequence'?r.actions:[r]
  return 'Предсмертный хрип: '+actions.map(rattleAction).join(', затем ')+'.'
}
export function abilities(s:CreatureState,tribe?:'beast'|'spore'|'void',printed=false){
  const aura=activeAuras(s).map(auraText).join(' ')
  return [...(s.deltas??[]).map(deltaText),tribe==='beast'?'Зверь':tribe==='spore'?'Спора':tribe==='void'?'Порождение':'',aura,s.attackBonus&&'+'+s.attackBonus+' к атаке',s.turnAttack&&'+'+s.turnAttack+' к атаке до конца хода',s.spellPower&&'Урон от заклинаний +'+s.spellPower,s.charge&&'Рывок',
    ...(s.drawMarks??[]).map(m=>'Метка «'+m.name+'» · добор заклинателя после гибели +'+m.amount),
    s.attackOverride&&'Атака равна '+(s.attackOverride.from==='hp'?'текущим':'максимальным')+' ОЗ до конца хода',
    !!s.enemyWardOwners?.length&&'Защита от вражеских заклинаний до начала следующего хода заклинателя',
    s.rush&&'Натиск',s.windfury&&'Неистовство ветра',
    s.silenced&&'Немота',s.taunt&&'Провокация',s.ward&&'Не может быть целью заклинаний',s.divine&&'Божественный щит',s.barrier&&'Неуязвимость',
    !printed&&s.lifesteal&&'Похищение жизни',s.cloak&&'Маскировка',s.freeze&&'Заморозка',!printed&&s.poison&&'Яд',!printed&&s.rebirth&&'Перерождение',
    s.burn?'Горение '+s.burn:'',!printed&&s.armor?'Броня '+s.armor:'',rattleText(s.rattle)]
    .filter(Boolean).join(' · ').replaceAll('. · ','. ')
}

export function cardText(card:Card,printed=false){
  if(card.kind!=='creature')return card.description
  const text=abilities(card.abilities??{},undefined,printed)
    .replace('Неуязвимость','Неуязвимость до конца хода')
  return [card.description,text].filter(Boolean).join(card.recipe&&card.description?.endsWith('.')?' ':' · ')
}

const normalized=(text:string)=>text.toLowerCase().replaceAll('ё','е')
export function matchesCard(card:Card,query:string){
  if(!query)return true
  return normalized(card.name+' '+cardText(card,true)+' '+cardType(card)).includes(normalized(query))
}
