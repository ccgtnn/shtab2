import {releaseKey} from '../profile/model.ts'
import type {Card} from '../domain/cards.ts'
import type {Rarity} from '../domain/factions.ts'

// Art direction fixtures only. No drop rates, grants or persistent inventory.
export function deal(pool:readonly Card[],round:number,legend:boolean){
  const slots:Rarity[]=['common','rare',legend?'legendary':'rare','common','epic']
  const used=new Set<string>()
  return slots.map(r=>{
    const options=pool.filter(c=>c.cardId&&releaseKey.test(c.cardId)&&!c.token&&c.rarity===r&&!used.has(c.cardId))
    if(!options.length)throw Error('В каталоге не хватает карт для показа')
    const card=options[round%options.length]
    used.add(card.cardId!)
    return card
  })
}

export const arrival=1850
export const clamp=(x:number)=>Math.min(1,Math.max(0,x))
export const ease=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)}
export function layout(width:number,height:number){
  const rows=width<height*1.75?[3,2]:[5]
  const w=Math.min(265,width/(rows[0]*1.1),(height/rows.length-32)/1.56)
  return rows.flatMap((n,j)=>Array.from({length:n},(_,i)=>({
    x:(i-(n-1)/2)*w*1.1,y:(j-(rows.length-1)/2)*(w*1.56+32),w,h:w*1.52
  })))
}
export class Pack{
  readonly cards:Card[]
  readonly starts:number[]
  elapsed=0
  constructor(cards:Card[]){
    this.cards=cards
    this.starts=cards.map(()=>Infinity)
  }
  get ready(){return this.elapsed>=arrival}
  get spotlight(){
    return this.starts.some((t,i)=>this.cards[i].rarity==='legendary'&&this.elapsed>=t&&this.elapsed<t+this.duration(i))
  }
  duration(i:number){return this.cards[i].rarity==='legendary'?2000:640}
  get done(){return this.starts.every((t,i)=>this.elapsed>=t+this.duration(i))}
  reveal(i:number){
    if(!this.ready||this.spotlight||this.starts[i]!==Infinity)return false
    this.starts[i]=this.elapsed
    return true
  }
  all(){
    if(!this.ready||this.spotlight)return
    let time=this.elapsed
    const pending=this.cards.map((_,i)=>i).filter(i=>this.starts[i]===Infinity)
    for(const i of pending.sort((a,b)=>this.duration(a)-this.duration(b))){
      this.starts[i]=time
      time+=285
    }
  }
  advance(dt:number,loaded=true){
    const before=this.elapsed
    this.elapsed=loaded?before+dt:Math.max(before,Math.min(before+dt,420))
    return this.starts.map((_,i)=>i).filter(i=>{
      const at=this.starts[i]+(this.cards[i].rarity==='legendary'?730:320)
      return before<at&&this.elapsed>=at
    }).sort((a,b)=>this.starts[a]-this.starts[b])
  }
}
