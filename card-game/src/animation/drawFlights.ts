import type {CardInstance} from '../domain/cards.ts'
import type {Box} from './handLayout.ts'

export const drawDuration=820
// A repeated card and even the same numeric ID in a different hand are distinct.
export class DrawFlights {
  private seen=new WeakSet<CardInstance>()
  private live=new Map<CardInstance,number>()
  get active(){return this.live.size>0}
  age(item:CardInstance){return this.live.get(item)}
  cancel(item:CardInstance){this.live.delete(item)}
  layout(cards:readonly CardInstance[],animate:boolean){
    for(const item of this.live.keys())if(!cards.includes(item))this.live.delete(item)
    let delay=0
    for(const item of cards){
      if(animate&&!this.seen.has(item)){
        this.live.set(item,delay)
        delay-=105
      }
      this.seen.add(item)
    }
  }
  advance(dt:number){
    for(const [card,age] of this.live){
      if(age+dt>=drawDuration)this.live.delete(card)
      else this.live.set(card,age+dt)
    }
  }
}

export function drawFrame(deck:{x:number,y:number,width:number},to:Box,age:number){
  if(age>=drawDuration)return
  const t=Math.max(0,age/drawDuration),u=t*t*(3-2*t)
  const arc=Math.sin(Math.PI*t),lift=arc*arc
  const size=deck.width+(to.width-deck.width)*u+to.width*.62*lift
  const turn=Math.sign(deck.x-to.x)
  return {
    x:deck.x+(to.x-deck.x)*u,
    y:deck.y+(to.y-deck.y)*u-Math.min(deck.y*.36,to.height*1.64)*lift,
    width:size,height:size*to.height/to.width,alpha:Math.min(1,t*8),
    angle:turn*arc*(t-.68)*.68,tilt:turn*65*(1-t)**3
  }
}
