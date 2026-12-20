import {cardArt} from '../workshop/cardArt.ts'
import type {Card} from '../domain/cards.ts'
import {deal} from './pack.ts'

// Keep only the next set. Reuse the workshop textures and yield between full-size canvases.
export function preparePack(pool:Card[]){
  let art:ReturnType<typeof cardArt>|undefined
  let next:ReturnType<typeof start>|undefined
  function start(round:number,legend:boolean){
    const cards=deal(pool,round,legend)
    const graphics=art??=cardArt()
    const ready=graphics.then(async g=>{
      await Promise.all(cards.map(c=>g.thumbnail(c.art).decode()))
      const faces:HTMLCanvasElement[]=[]
      for(const card of cards){
        await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
        if(next?.cards!==cards)throw Error('Набор изменён')
        faces.push(g.surfaceFor(card).preview())
      }
      return faces
    })
    void ready.catch(()=>{
      if(next?.cards===cards){art=undefined;next=undefined}
    })
    return {round,legend,cards,ready}
  }
  return (round:number,legend:boolean)=>{
    if(!next||next.round!==round||next.legend!==legend)next=start(round,legend)
    return next
  }
}
