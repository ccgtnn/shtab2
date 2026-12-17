export type AttackAbilities=Readonly<{charge?:boolean,rush?:boolean,windfury?:boolean,spellPower?:number}>
export type CardSpell='silence'|'spark'|'fireball'|'judgment'|'meteor'|'chain'|'bolt'|'tempest'
export type Card = {
  name:string
  description:string
  art:string
  cost:number
} & ({kind:'spell',spell:CardSpell} | {kind:'creature',attack:number,health:number,battlecry?:Battlecry,legend?:boolean,abilities?:AttackAbilities})

export type Battlecry={kind:'freeze',target:'character'|'creature'}|{kind:'frostWave',damage:number}
export type Creature=Extract<Card,{kind:'creature'}>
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
  creature(id:number){
    const card=this.items.find(item=>item.id===id)?.card
    return card?.kind==='creature'&&card.cost<=this.current?card:undefined
  }
  summon(id:number,place:(card:Creature)=>number|undefined){
    const card=this.creature(id)
    if(!card)return
    const unit=place(card)
    if(unit===undefined)return
    this.current-=card.cost
    this.remove(id)
    return unit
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
