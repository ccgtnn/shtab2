import type {Card} from '../domain/cards.ts'
import type {SchoolPrice} from '../domain/effects/schoolPrice.ts'

// Charges belong to the hero, survive the source and stack independently.
export class SchoolPrices {
  private grants:(SchoolPrice & {owner:number})[]=[]
  copyPrices(source:SchoolPrices){this.grants=source.grants.map(g=>({...g}))}
  clear(){this.grants=[]}
  add(owner:number,step:SchoolPrice){this.grants.push({...step,owner})}
  adjustment(owner:number,card:Card){
    if(card.kind!=='spell')return 0
    return this.grants.reduce((sum,g)=>sum+(g.owner===owner&&g.school===(card.school??'none')?g.delta:0),0)
  }
  paid(owner:number,card:Extract<Card,{kind:'spell'}>){
    const remaining:number[]=[]
    this.grants=this.grants.filter(g=>{
      if(g.owner!==owner||g.school!==(card.school??'none'))return true
      remaining.push(--g.count)
      return g.count>0
    })
    return remaining
  }
}
