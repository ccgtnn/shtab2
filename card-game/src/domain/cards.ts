import type {Crop} from './crop.ts'
import type {Identity} from './factions.ts'
export type Tribe='machine'|'soldier'|'beast'|'spore'|'void'|'tentacle'|'ancient'
export type AuraTarget=Tribe|'all'
// Existing saves without a target use the original Beast rule.
export type Aura=import('./effects/modifiers.ts').Multiplier|{kind:'neighbors',attack:number}|{kind:'otherBeasts',attack:number,health?:number,rush?:true,target?:AuraTarget,self?:boolean}
  |{kind:'beastCharge',target?:AuraTarget,self?:boolean}
  |{kind:'void',attack:number,health:number}|{kind:'discount'|'tax',amount:number}
export type AttackAbilities=Readonly<{charge?:boolean,rush?:boolean,windfury?:boolean,spellPower?:number}>
export type Rattle=RattleAction|{kind:'sequence',actions:RattleAction[]}
export type RattleAction=SimpleRattle|{kind:'conditional',test:import('./effects/model.ts').Filter,actions:SimpleRattle[]}
export type SimpleRattle={kind:'mana',step:import('./effects/mana.ts').Mana}|{kind:'control',step:Extract<import('./effects/control.ts').Control,{target:'randomEnemyUnit'}>}|{kind:'copyCards',step:import('./effects/cardCopy.ts').CopyCards}|{kind:'resurrect',step:Extract<import('./effects/creation.ts').Creation,{grave:unknown}>}|{kind:'grantShield'}|{kind:'returnSelf'}|number|{kind:'hero',step:{action:'heal'|'armor',target:'ownHero',amount:number}}|{kind:'draw',step:import('./effects/model.ts').DrawStep}|{kind:'summon',card:Creature,count:number,step?:import('./effects/creation.ts').Creation}|{kind:'random',damage:number}
export type UnitAbilities=AttackAbilities & {ward?:boolean,taunt?:boolean,divine?:boolean,cloak?:boolean,poison?:boolean,
  lifesteal?:boolean,rebirth?:boolean,barrier?:boolean,armor?:number,rattle?:Rattle,aura?:Aura,auras?:readonly Aura[]}
export type CardSpell='silence'|'spark'|'fireball'|'judgment'|'meteor'|'chain'|'bolt'|'tempest'
export type CardProfile={
  deathFx?:import('./combatFx.ts').DeathFx
  summon?:import('./summon.ts').SummonProfile
  color:'Бирюзовый'|'Багровый'|'Фиолетовый'
  manualColor?:boolean
  gold?:boolean
  crop?:Crop
  portrait?:{zoom?:number,panX?:number,panY?:number}
  placement?:{placementStyle?:'A'|'B'|'C'|'D'|'E'|'F',placementSpeed?:number,placementSize?:number,placementPower?:number}
}
export type Card = Partial<Identity> & {
  recipe?:import('./effects/model.ts').Recipe
  readonly cardId?:string
  readonly token?:boolean
  profile?:CardProfile
  name:string
  description:string
  art:string
  cost:number
} & ({kind:'weapon',cardId:string,attack:number,durability:number} | {kind:'spell',spell:CardSpell,damage?:number} | {kind:'creature',material?:import('./combatFx.ts').BodyMaterial,tribe?:Tribe,attack:number,health:number,battlecry?:Battlecry,legend?:boolean,abilities?:UnitAbilities})

export type Battlecry=
  | {kind:'freeze',target:'character'|'creature'}
  | {kind:'frostWave',damage:number}
  | {kind:'heal',target:'character',amount:number}
  | {kind:'boost',target:'creature',amount:number}
  | {kind:'destroy',target:'creature',minimum:number}
export type Creature=Extract<Card,{kind:'creature'}>
export type CardInstance={readonly id:number,readonly card:Card}

export class Hand {
  private readonly discount:()=>number
  constructor(discount=()=>0){this.discount=discount}
  private readonly fixedPrices=new WeakMap<Card,number>()
  private readonly adjustments=new WeakMap<Card,number>()
  adjustment?:(card:Card)=>number
  cost(card:Card){
    const fixed=this.fixedPrices.get(card)
    if(fixed!==undefined)return fixed
    const delta=(this.adjustments.get(card)??0)+(this.adjustment?.(card)??0)
    const base=this.baseCost(card)
    return Math.max(0,base+delta)
  }
  private baseCost(card:Card){
    return card.kind==='spell'?Math.max(card.cost>0?1:0,card.cost-this.discount()):card.cost
  }
  private current=10
  get mana(){return this.current}
  setMana(value:number){
    if(Number.isInteger(value)&&value>=0&&value<=10)this.current=value
  }
  private pay(id:number,price:number){
    this.current-=price
    this.remove(id)
  }
  equip(id:number){
    const card=this.items.find(item=>item.id===id)?.card
    if(card?.kind!=='weapon')return
    const price=this.cost(card)
    if(price>this.current)return
    this.pay(id,price)
    return {card,price}
  }
  spell(id:number){
    const card=this.items.find(item=>item.id===id)?.card
    return card?.kind==='spell'&&this.cost(card)<=this.current?card.spell:undefined
  }
  play(id:number,launch:(spell:CardSpell)=>boolean){
    const card=this.items.find(item=>item.id===id)?.card
    if(card?.kind!=='spell')return false
    const price=this.cost(card)
    if(price>this.current||!launch(card.spell))return false
    this.pay(id,price)
    return true
  }
  creature(id:number){
    const card=this.items.find(item=>item.id===id)?.card
    return card?.kind==='creature'&&this.cost(card)<=this.current?card:undefined
  }
  summon(id:number,place:(card:Creature)=>number|undefined){
    const card=this.creature(id)
    if(!card)return
    const cost=this.cost(card)
    const unit=place(card)
    if(unit===undefined)return
    this.pay(id,cost)
    return unit
  }
  private serial=0
  private items:CardInstance[]=[]
  copyHand(source:Hand){
    this.current=source.current
    this.serial=source.serial
    this.items=source.items.slice()
    for(const {card} of this.items){
      const fixed=source.fixedPrices.get(card),delta=source.adjustments.get(card)
      if(fixed!==undefined)this.fixedPrices.set(card,fixed)
      if(delta!==undefined)this.adjustments.set(card,delta)
    }
  }
  get cards():readonly CardInstance[]{return this.items}
  private readonly drawn=new WeakSet<CardInstance>()
  fromDeck(item:CardInstance){return this.drawn.has(item)}
  addFromDeck(card:Card,delta=0){
    if(!this.add(card,delta))return false
    this.drawn.add(this.items.at(-1)!)
    return true
  }
  add(card:Card,delta=0,fixed?:number){
    if(this.items.length>=10)return false
    // Hand-only prices never travel through another zone into a later hand.
    if(delta||fixed!==undefined||this.fixedPrices.has(card)||this.adjustments.has(card))card={...card}
    if(fixed!==undefined)this.fixedPrices.set(card,fixed)
    if(delta)this.adjustments.set(card,delta)
    this.items.push({id:++this.serial,card})
    return true
  }
  replace(id:number,incoming:Card,origin:'deck'|'effect'='effect'){
    const i=this.items.findIndex(x=>x.id===id)
    if(i<0)return
    const outgoing=this.items[i].card
    this.items[i]={id:++this.serial,card:{...incoming}}
    if(origin==='deck')this.drawn.add(this.items[i])
    return {...outgoing}
  }
  remove(id=this.items.at(-1)?.id){
    this.items=this.items.filter(item=>item.id!==id)
  }
}
