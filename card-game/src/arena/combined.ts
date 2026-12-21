import {mark} from './hunt.ts'
import {isRitual} from '../domain/effects/rituals.ts'
import {resolveRitual} from './rituals.ts'
import {templates} from '../domain/effects/creation.ts'
import {combinedText,type Combined} from '../domain/effects/combined.ts'
import type {Match} from './match.ts'
import type {Card} from '../domain/cards.ts'
import type {CastState} from './spells.ts'
import {createUnits} from './creation.ts'
import {directedDamage,grantArmor} from './recipe.ts'
import {launchHits} from './area.ts'

export function boostHero(g:Match,name:string,attack:number,armor:number){
  g.states.boost(g.arena.ownHero,attack)
  grantArmor(g,name,true,armor)
  g.history.step(name+' · атака героя +'+attack+' до конца хода')
}

export function resolveCombined(g:Match,s:Combined,card:Extract<Card,{kind:'spell'}>,cost:number,to:number):CastState|void{
  if(isRitual(s))return resolveRitual(g,s,card,cost,to)
  const a=g.arena,name=card.name
  const draw=(amount:number)=>g.drawCards({action:'draw',target:'deck',amount},true,name)
  const rows=[a.row(0),a.row(1)]
  switch(s.action){
    case 'armorShot':{
      const armor=g.states.get(a.ownHero).armor??0
      if(armor+g.spellPower>0&&directedDamage(g,to,card.spell,armor))return {name,cost,rows}
      return
    }
    case 'ashDraw':return draw(s.amount+Number([...rows[1],a.enemyHero].some(id=>g.states.get(id).burn)))
    case 'soldierDraw':{
      const n=rows[0].filter(id=>a.card(id)?.tribe==='soldier').length
      if(n)draw(Math.min(n,s.amount))
      return
    }
    case 'prey':mark(g,to);return draw(s.amount)
    case 'markVolley':
      for(const id of rows[1])mark(g,id)
      if(launchHits(g,a.ownHero,rows[1],s.amount+g.spellPower))return {name,cost,rows}
      return
    case 'weaponBuff':
      g.gear.sharpen(g.gear.seat(g,true),s.amount)
      g.history.step(name+' · атака оружия +'+s.amount)
      return
    case 'heroBoost':return boostHero(g,name,s.amount,s.armor)
    case 'drawByAttack':return draw(Math.min(s.amount,rows[0].filter(id=>a.power(id)===s.attack).length))
    case 'destroySpawn':{
      const ally=a.friendly(to)
      g.cries.destroy(g,[to],true)
      if(!a.shown[to])createUnits(g,{action:'create',target:'free',zone:'board',amount:s.amount,token:templates[s.template]},ally,to)
      return
    }
    case 'damageSpawn':{
      const ids=rows[1]
      if(!launchHits(g,a.ownHero,ids,s.amount+g.spellPower))return
      return {name,cost,rows,continuation:true,resume:()=>{
        const amount=ids.filter(id=>!a.shown[id]).length
        if(amount)createUnits(g,{action:'create',target:'free',zone:'board',amount,token:templates[s.template]})
        return false
      }}
    }
    case 'damageChoice':{
      const bonus=g.spellPower,life=a.shown[to]+(g.states.get(to).armor??0)
      let take=false
      const hit=(amount:number)=>directedDamage(g,to,card.spell,amount)
      g.decisions.open({cards:[card],confirmation:{title:name,detail:'Цель · '+a.card(to)?.name+' · '+a.shown[to]+' ОЗ'},
        description:combinedText(s,bonus),action:'Урон '+(s.amount+bonus),skip:'Урон '+(s.alternate+bonus)+' + добор',
        preferSkip:g.hand.cards.length<10&&(g.player?.remaining??0)>0&&
          (a.friendly(to)||!!g.states.get(to).divine||life<=s.alternate+bonus||life>s.amount+bonus)
      },()=>hit(s.amount),()=>{take=true;hit(s.alternate)})
      return {name,cost,rows,continuation:true,resume:()=>{
        if(take&&!a.closed)draw(s.draw)
        return false
      }}
    }
  }
}
