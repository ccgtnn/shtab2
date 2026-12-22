import {Equipment,heroHit} from '../domain/effects/weapons.ts'
import {gearRules} from '../domain/effects/equipment.ts'
import type {Seat} from '../domain/duel.ts'
import type {Card,Creature} from '../domain/cards.ts'
import type {Hit} from '../animation/arena.ts'
import type {Match} from './match.ts'
import {grantArmor} from './recipe.ts'
import {applyGroup} from './groupStats.ts'

export class BattleGear extends Equipment{
  private bonuses:{seat:Seat,amount:number,ends:number}[]=[]
  copyGear(source:BattleGear){
    this.copySlots(source)
    this.bonuses=source.bonuses.map(b=>({...b}))
  }
  seat(g:Match,ally:boolean):Seat{
    const active=g.duel?.active.seat??0
    return ally?active:active===0?1:0
  }
  endTurn(seat:Seat){
    this.bonuses=this.bonuses.filter(b=>b.seat!==seat||--b.ends>0)
  }
  power(g:Match,id:number){
    const a=g.arena
    const seat=this.seat(g,id===a.ownHero||a.friendly(id))
    const slot=this.slot(seat)
    if(a.hero(id))return this.bonuses.reduce((sum,b)=>sum+(b.seat===seat?b.amount:0),slot?.weapon.attack??0)
    if(!slot||g.states.get(id).silenced)return 0
    return gearRules(a.card(id)?.recipe).reduce((sum,s)=>sum+(s.kind==='armed'?s.amount:0),0)
  }
  play(g:Match,card:Extract<Card,{kind:'weapon'}>,cost:number){
    g.history.summon({name:card.name,cost})
    this.wield(g,card)
  }
  wield(g:Match,card:import('../domain/effects/weapons.ts').Weapon){
    const broken=this.equip(this.seat(g,true),card)
    if(broken)this.onBreak(g,broken)
  }
  enter(g:Match,card:Creature){
    for(const rule of gearRules(card.recipe)){
      if(rule.kind!=='repair'&&rule.kind!=='sabotage')continue
      const own=rule.kind==='repair',seat=this.seat(g,own)
      const before=this.slot(seat)?.remaining
      const broken=this.change(seat,own?rule.amount:-rule.amount)
      g.history.step(card.name+' · '+(before?'прочность '+before+' → '+(this.slot(seat)?.remaining??0):'нет оружия'))
      if(broken)this.onBreak(g,broken)
    }
  }
  private onBreak(g:Match,broken:NonNullable<ReturnType<Equipment['equip']>>){
    g.history.step('Сломано оружие · '+(broken.weapon.name??broken.weapon.cardId))
    for(const side of [0,1] as const)for(const id of g.arena.row(side)){
      if(g.states.get(id).silenced)continue
      for(const s of gearRules(g.arena.card(id)?.recipe))if(s.kind==='scrap'){
        g.states.modify([id],{action:'groupStats',target:'allUnits',attack:s.amount,health:s.amount,duration:'board'},
          side?g.arena.enemyHero:g.arena.ownHero)
      }
    }
  }
  strike(g:Match,hit:Hit,before:number){
    const a=g.arena,seat=this.seat(g,true)
    const slot=this.slot(seat)
    const repair=slot&&!slot.trophyUsed&&g.states.get(hit.to).marked?
      gearRules(slot.weapon.recipe).reduce((n,s)=>s.kind==='trophy'?n+s.amount:n,0):0
    const result=this.contact(seat,heroHit(a.hero(hit.to)?'hero':'creature',before,hit.direct!),repair)
    if(result.kill&&repair)g.history.step('Убийство по Метке · прочность восстановлена')
    for(const s of gearRules(result.weapon?.recipe)){
      if(s.kind==='inspire'){
        const allies=a.row(0)
        if(!allies.length)continue
        const id=allies[Math.floor(g.random()*allies.length)]
        g.states.modify([id],{action:'groupStats',target:'allUnits',attack:s.amount,health:s.amount,duration:'board'},a.ownHero)
        g.history.step((result.weapon?.name??'Оружие')+' · +'+s.amount+'/+'+s.amount)
      }
      if(s.kind==='kill'&&result.kill){
        this.bonuses.push({seat,amount:s.amount,ends:2})
        g.history.step((result.weapon?.name??'Оружие')+' · атака героя +'+s.amount+' до конца вашего следующего хода')
      }
      if(s.kind==='excess'&&result.excess)grantArmor(g,result.weapon?.name??'Оружие',true,result.excess*s.amount)
    }
    for(const id of a.row(0)){
      if(g.states.get(id).silenced)continue
      for(const s of gearRules(a.card(id)?.recipe))if(s.kind==='rally'){
        applyGroup(g,{action:'groupStats',target:'allUnits',attack:s.amount,health:0,duration:'turn',filter:{side:'ally',health:'any'}},id)
      }
    }
    if(result.broken)this.onBreak(g,result.broken)
  }
}
