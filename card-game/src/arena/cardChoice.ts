import {sample} from '../domain/effects/sample.ts'
import type {Card} from '../domain/cards.ts'
import {choiceText,type CardChoice} from '../domain/effects/cardChoice.ts'
import {copyPool,giveCopies,resolvedCopy} from './cardCopy.ts'
import type {Match} from './match.ts'

export type Offer=Readonly<{cards:readonly Card[],pickTop?:true,bottom?:true,confirmation?:{title:string,detail:string},action:string,skip?:string,preferSkip?:boolean,description:string}>

// The UI receives a stable snapshot. A stale click must never settle another decision.
export class Decisions{
  private current?:{offer:Offer,commit:(index:number)=>void,alternate?:()=>void,done?:()=>void}
  get pending(){return this.current?.offer}
  clear(){this.current=undefined}
  open(offer:Offer,commit:(index:number)=>void,alternate?:()=>void){
    if(this.current||!offer.cards.length)return
    this.current={offer,commit,alternate}
  }
  after(done:()=>void){
    if(this.current)this.current.done=done
    else done()
  }
  answer(offer:Offer,index:number|null){
    const active=this.current
    if(!active||active.offer!==offer)return false
    if(index===null?!offer.skip:!Number.isInteger(index)||index<0||index>=offer.cards.length)return false
    this.clear()
    if(index!==null)active.commit(index)
    else active.alternate?.()
    active.done?.()
    return true
  }
}

export function canOffer(g:Match,s:CardChoice,id:number){
  if(s.mode==='copy')return copyPool(g,s.copy,true,{hand:id}).length>0
  return !!g.player?.remaining&&(s.mode==='bottom'||g.hand.cards.some(x=>x.id!==id))
}

export function offerCards(g:Match,s:CardChoice,unit?:number){
  const description=choiceText(s)
  const skip=s.optional?'Пропустить':undefined
  if(s.mode==='copy'){
    const copy=resolvedCopy(g,s.copy,true,unit)
    const pool=copyPool(g,copy,true,{unit})
    if(!pool.length||g.hand.cards.length===10)return
    const cards=s.copy.order==='random'?sample(pool,s.copy.amount,g.random):pool.slice(0,s.copy.amount)
    g.decisions.open({description:choiceText({...s,copy}),cards,action:copy.copies===1?'Получить копию':'Получить копии',skip},i=>{
      const n=giveCopies(g.hand,copy,cards[i])
      g.history.step('Выбор карты · получено копий: '+n)
    })
    return
  }
  const player=g.player
  if(!player?.remaining)return
  if(s.mode==='bottom'){
    const [top]=player.deckSnapshot()
    g.decisions.open({description,bottom:true,cards:[top],action:'Отправить вниз',skip:s.optional?'Оставить сверху':undefined},()=>{
      player.moveTopToBottom()
      g.history.step('Верхняя карта перемещена вниз колоды')
    })
    return
  }
  const hand=player.hand.cards.slice()
  g.decisions.open({description,cards:hand.map(x=>x.card),action:'Обменять',skip},i=>{
    if(player.exchange(hand[i].id,g.random))g.history.step('Карта обменена с колодой')
  })
}
