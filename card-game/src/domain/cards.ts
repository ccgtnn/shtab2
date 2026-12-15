export type CardSpell='spark'|'fireball'|'judgment'|'meteor'
export type Card = {
  name:string
  description:string
  art:string
  cost:number
} & ({kind:'spell',spell:CardSpell} | {kind:'creature',attack:number,health:number})

export type CardInstance={readonly id:number,readonly card:Card}

export class Hand {
  private current=10
  get mana(){return this.current}
  setMana(value:number){
    if(Number.isInteger(value)&&value>=0&&value<=10)this.current=value
  }
  spell(id:number){
    const card=this.items.find(item=>item.id===id)?.card
    return card?.kind==='spell'&&card.cost<=this.current?card.spell:undefined
  }
  play(id:number,launch:(spell:CardSpell)=>boolean){
    const card=this.items.find(item=>item.id===id)?.card
    if(card?.kind!=='spell'||card.cost>this.current||!launch(card.spell))return false
    this.current-=card.cost
    this.remove(id)
    return true
  }
  private serial=0
  private items:CardInstance[]=[]
  get cards():readonly CardInstance[]{return this.items}
  add(card:Card){
    if(this.items.length<10)this.items.push({id:++this.serial,card})
  }
  remove(id=this.items.at(-1)?.id){
    this.items=this.items.filter(item=>item.id!==id)
  }
}
