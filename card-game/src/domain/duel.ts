import {qualifiesDraw} from './effects/drawSearch.ts'
import type {DrawStep} from './effects/model.ts'
import type {School,Faction} from './factions.ts'
import {deckFaction} from './effects/factionFilter.ts'
import {Hand,type Card} from './cards.ts'

export type Seat=0|1
export type Draw='card'|'burn'|'fatigue'

export class Player {
  readonly faction:ReturnType<typeof deckFaction>
  readonly hand:Hand
  private pile:Card[]
  readonly roster:readonly Card[]
  private predict?: (matches:(card:Card)=>boolean)=>Card|undefined
  powerUsed=false
  maximum=0
  fatigue=0
  readonly seat:Seat
  constructor(seat:Seat,cards:readonly Card[],random:()=>number,discount:()=>number,hand?:Hand,home?:Faction){
    this.faction=home??deckFaction(cards)
    this.seat=seat
    this.hand=hand??new Hand(discount)
    if(!hand)this.hand.setMana(0)
    // Canonical starting list, independent of the deal even with pre-shuffled inputs.
    this.roster=cards.slice().sort((a,b)=>(a.cardId??a.art).localeCompare(b.cardId??b.art))
    this.pile=cards.slice()
    for(let i=this.pile.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1))
      const swap=this.pile[i]
      this.pile[i]=this.pile[j]
      this.pile[j]=swap
    }
  }
  maskPile(size:number,unknown:Card,predict?:Player['predict']){
    this.pile=Array(size).fill(unknown)
    this.predict=predict
  }
  // Top first, detached from the draw pile.
  deckSnapshot(){return this.pile.slice().reverse()}
  takeRandom(eligible:(card:Card)=>boolean,random:()=>number){
    const indices=this.pile.flatMap((card,i)=>eligible(card)?[i]:[])
    if(indices.length)return this.pile.splice(indices[Math.floor(random()*indices.length)],1)[0]
  }
  opening(size:number){
    const quest=this.pile.findIndex(c=>c.recipe?.effects.some(e=>e.steps.some(s=>'action' in s&&s.action==='summonQuest')))
    if(quest>=0&&size>0)this.hand.addFromDeck(this.pile.splice(quest,1)[0])
    while(this.hand.cards.length<Math.min(10,size)&&this.remaining)this.draw()
  }
  chooseTop(n:number,index:number){
    const top=this.pile.splice(-n).reverse()
    const [card]=top.splice(index,1)
    this.pile.unshift(...top.reverse())
    if(card)this.hand.addFromDeck(card)
  }
  shuffleIn(card:Card,count:number,random:()=>number){
    for(let i=0;i<count;i++)this.pile.splice(Math.floor(random()*(this.remaining+1)),0,{...card})
  }
  moveTopToBottom(){
    const top=this.pile.pop()
    if(top)this.pile.unshift(top)
  }
  exchange(id:number,random:()=>number){
    if(!this.pile.length||!this.hand.cards.some(x=>x.id===id))return false
    const i=Math.floor(random()*this.pile.length)
    const card=this.hand.replace(id,this.pile[i],'deck')
    if(!card)return false
    this.pile[i]=card
    return true
  }
  get remaining(){return this.pile.length}
  draw():Draw
  draw(step:DrawStep,used:Set<School>,random?:()=>number):Draw|'miss'
  draw(step?:DrawStep,used=new Set<School>(),random=Math.random):Draw|'miss'{
    let index=this.pile.length-1
    if(step&&step.target!=='deck'){
      const matches=(c:Card)=>step.target==='search'?qualifiesDraw(c,step,used):
        step.target==='spellDeck'?c.kind==='spell':c.cost>=5
      if(this.predict){
        const estimate=index>=0&&this.predict(matches)
        if(!estimate)return 'miss'
        if(step.target==='search'&&step.school==='distinct'&&estimate.school)used.add(estimate.school)
        // Only the anonymous placeholder can reach the simulated hand.
      }else if(step.target==='search'&&step.random){
        const choices:number[]=[]
        for(let i=index;i>=0;i--)if(matches(this.pile[i]))choices.push(i)
        if(!choices.length)return 'miss'
        index=choices[choices.length===1?0:Math.floor(random()*choices.length)]
      }else while(index>=0&&!matches(this.pile[index]))index--
      if(index<0)return 'miss'
    }
    const card=this.pile.splice(index,1)[0]
    if(!card){this.fatigue++;return 'fatigue'}
    if(step?.target==='search'&&step.school==='distinct'&&card.school)used.add(card.school)
    return this.hand.addFromDeck(card,step?.target==='search'?step.delta:0)?'card':'burn'
  }
  begin(){
    this.powerUsed=false
    this.maximum=Math.min(10,this.maximum+1)
    this.hand.setMana(this.maximum)
    return this.draw()
  }
}

export class Duel {
  readonly players:readonly [Player,Player]
  draw:Draw='card'
  turn=1
  get active(){return this.players[(this.turn-1)%2]}
  get rival(){return this.players[this.turn%2]}
  constructor(decks:readonly [readonly Card[],readonly Card[]],random:()=>number,discount:(seat:Seat)=>number,homes?:readonly (Faction|undefined)[]){
    this.players=[new Player(0,decks[0],random,()=>discount(0),undefined,homes?.[0]),new Player(1,decks[1],random,()=>discount(1),undefined,homes?.[1])]
    for(const player of this.players){
      player.opening(3+player.seat)
    }
  }
}
