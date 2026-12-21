import type {Match} from './match.ts'
import type {Card} from '../domain/cards.ts'
import {ritualText,type Ritual} from '../domain/effects/rituals.ts'
import {templates} from '../domain/effects/creation.ts'
import {inserts} from '../release/bonuses.ts'
import {createUnits} from './creation.ts'
import {dealLoss} from './loss.ts'
import {resolveDestroy} from './destruction.ts'
import {directedDamage} from './recipe.ts'
import {launchHits} from './area.ts'
import type {CastState} from './spells.ts'

export function resolveRitual(g:Match,s:Ritual,card:Extract<Card,{kind:'spell'}>,cost:number,to:number):CastState|void{
  const {arena:a,player}=g,hero=a.ownHero,rows=[a.row(0),a.row(1)]
  const {name}=card,n=s.amount
  const draw=()=>g.drawCards({action:'draw',target:'deck',amount:n},true,name)
  switch(s.action){
    case 'summonQuest':return g.quests.start(g,s)
    case 'skipDraw':
      g.states.grant(to,{skipAttack:true})
      draw()
      return
    case 'pickTop':{
      if(!player?.remaining)return
      const cards=player.deckSnapshot().slice(0,n)
      g.decisions.open({description:ritualText(s,0),cards,pickTop:true,action:'Взять карту'},i=>{
        player.chooseTop(n,i)
        g.history.step(name+' · взята карта, вниз колоды — '+(cards.length-1))
      })
      return
    }
    case 'sacrificeDraw':case 'destroyShuffle':
      g.cries.destroy(g,[to],true)
      if(!('insert' in s))draw()
      else{
        const curse=inserts[s.insert]
        if(g.duel)g.duel.rival.shuffleIn(curse,n,g.random)
        else g.trialDeck=[...(g.trialDeck??[]),...Array.from({length:n},()=>({...curse}))]
        g.history.step(name+' · в колоду противника — '+n+' × '+curse.name)
      }
      return
    case 'killHeal':
      if(!directedDamage(g,to,card.spell,n))return
      return {name,cost,rows,resume:()=>{
        if(!a.shown[to]&&!a.closed)g.history.heal(true,a.healHero(hero,s.value),name)
        return false
      }}
    case 'waveSelf':
      if(launchHits(g,hero,[...rows[0],...rows[1],hero],n+g.spellPower))return {name,cost,rows}
      return
    case 'wipeSelf':
      resolveDestroy(g,{action:'destroy',target:'allOthers'},hero)
      dealLoss(g,hero,n,name)
      return
    case 'hurtHero':case 'hurtBuff':case 'hurtSpawn':
      dealLoss(g,hero,n,name)
      if(a.closed)return
      if(s.action==='hurtSpawn')createUnits(g,{action:'create',target:'free',zone:'board',token:templates[s.template],amount:s.count})
      if(s.action==='hurtBuff')g.states.modify([to],{action:'groupStats',target:'allUnits',attack:s.value,health:s.value,duration:'board'},hero)
  }
}
