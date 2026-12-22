import type {Match} from './match.ts'
import type {Mana} from '../domain/effects/mana.ts'
import type {Card} from '../domain/cards.ts'
import {manaText} from '../domain/effects/mana.ts'

export function gainCrystals(g:Pick<Match,'duel'|'player'|'history'>,ally:boolean,amount:number){
  const player=ally?g.player:g.duel?.rival
  if(!player)return
  const gained=Math.min(amount,10-player.maximum)
  player.maximum+=gained
  if('states' in g)(g as Match).states.onAuraChange?.()
  g.history.step((ally?'Наши кристаллы':'Кристаллы соперника')+' +'+gained+' · '+player.maximum+'/10')
}
export function resolveMana(g:Match,s:Mana,card:Card){
  if(s.mode==='temporary'){
    const before=g.hand.mana
    g.hand.setMana(Math.min(10,before+s.amount))
    g.history.step(card.name+' · мана +'+(g.hand.mana-before))
    return
  }
  const gain=()=>gainCrystals(g,true,s.amount)
  if(!('draw' in s))return gain()
  const draw=()=>g.drawCards({action:'draw',target:'deck',amount:s.draw},true,card.name)
  const maximum=g.player?.maximum??0
  if(s.mode==='overflow')return maximum===10?draw():gain()
  const preferDraw=maximum===10||maximum>=8&&g.hand.cards.length<=4&&(g.player?.remaining??0)>=s.draw
  g.decisions.open({cards:[card],confirmation:{title:card.name,detail:'Кристаллы   '+maximum+'/10\nКарт в руке   '+g.hand.cards.length+'/10'},
    description:manaText(s),action:'Кристаллы +'+s.amount,skip:'Добор '+s.draw,preferSkip:preferDraw},gain,draw)
}
