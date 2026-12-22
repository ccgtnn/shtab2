import type {Match} from './match.ts'
import type {Card,Creature} from '../domain/cards.ts'
import type {Mode} from '../domain/effects/reinforcement.ts'
import {templates} from '../domain/effects/creation.ts'
import {createUnits} from './creation.ts'
import {printedCreature} from './handEffects.ts'
import {mark} from './hunt.ts'
import {applyBurn} from './burning.ts'
import {directedDamage,grantArmor} from './recipe.ts'

const pick=<T>(g:Match,items:readonly T[])=>items[Math.floor(g.random()*items.length)]
export function trait(card?:Creature){
  return card?.recipe?.version===3?card.recipe.trait:undefined
}
export function conditionBonus(g:Match,id:number){
  const a=g.arena,kind=trait(a.card(id))
  if(!kind||g.states.get(id).silenced)return 0
  const own=a.friendly(id)
  if(kind==='pack')return a.row(own?0:1).some(k=>k!==id&&a.card(k)?.tribe==='beast')?2:0
  if(kind==='awaken')return ((own?g.player:g.duel?.rival)?.maximum??10)>=8?4:0
  return 0
}
export function boarding(g:Match){
  for(const id of g.arena.row(0)){
    if(trait(g.arena.card(id))==='boarding'&&!g.states.get(id).silenced)
      createUnits(g,{action:'create',zone:'board',target:'free',amount:2,token:templates.pirate},true,id)
  }
}
export function spores(g:Match,id:number){
  for(const owner of g.states.get(id).sporeOwners??[])
    createUnits(g,{action:'create',zone:'board',target:'free',amount:2,token:templates.spore},owner===g.arena.ownHero)
}
export function react(g:Match,mode:Mode,ally:boolean){
  const a=g.arena,row=a.row(ally?1:0)
  if(mode==='ignite')applyBurn(g,[pick(g,[...row,ally?a.enemyHero:a.ownHero])],1)
  if(mode==='trophy'){
    const targets=row.filter(id=>!g.states.get(id).marked)
    if(targets.length)mark(g,pick(g,targets))
  }
}
function buff(g:Match,id:number,attack:number,health=0){
  g.states.modify([id],{action:'groupStats',target:'allUnits',attack,health,duration:'board'},g.arena.ownHero)
}
export function enter(g:Match,id:number,mode:Mode,to?:number){
  const a=g.arena,s=g.states,hero=a.ownHero,row=a.row(0),card=a.card(id)!
  switch(mode){
    case 'siege':
      if((s.get(hero).armor??0)<5)return
      g.decisions.open({cards:[card],action:'Потратить 5 брони',skip:'Отказаться',description:'+5 к атаке и натиск',
        confirmation:{title:card.name,detail:'Броня героя · '+s.get(hero).armor}},()=>{
        const armor=s.get(hero).armor??0
        if(armor<5||!a.shown[id])return
        s.grant(hero,{armor:armor-5})
        buff(g,id,5)
        s.grant(id,{rush:true})
        a.spent.delete(id)
      })
      return
    case 'frostArmor':{
      const n=[...a.row(1),a.enemyHero].filter(k=>s.get(k).freeze).length
      if(n)grantArmor(g,card.name,true,n*2)
      return
    }
    case 'flank':
      for(const k of [row[row.indexOf(id)-1],row[row.indexOf(id)+1]])if(k!==undefined)s.grant(k,{divine:true})
      return
    case 'absorb':{
      const ids=row.filter(k=>k!==id&&a.card(k)?.tribe==='spore'&&!s.get(k).barrier)
      if(ids.length){
        g.cries.destroy(g,ids)
        const n=ids.filter(k=>!a.shown[k]).length
        buff(g,id,2*n,2*n)
      }
      return
    }
    case 'forge':g.gear.improve(g.gear.seat(g,true));return
    case 'dispel':g.secrets.dispel(g,a.enemyHero);return
    case 'shatter':
      if(to!==undefined)s.grant(to,{armor:Math.max(0,(s.get(to).armor??0)-10)})
      return
    case 'swap':
      if(to===undefined)return
      if(!a.power(to))g.cries.destroy(g,[to])
      else a.swapStats(to)
      return
    case 'fill':{
      const pool=g.library.filter(c=>c.kind==='creature'&&c.attack===1&&!c.token)
      while(pool.length&&g.hand.cards.length<10){
        if(!g.hand.add({...pick(g,pool)}))break
      }
    }
  }
}
export function offerings(g:Pick<Match,'arena'|'states'>){
  return g.arena.row(0).filter(k=>!g.states.get(k).barrier)
}
export function castSpecial(g:Match,mode:Mode,card:Extract<Card,{kind:'spell'}>,to:number,cost:number){
  const a=g.arena,s=g.states
  switch(mode){
    case 'weaken':buff(g,to,-Math.min(3,a.power(to)));return
    case 'dance':s.boost(to,g.plays.has(g,'any')?4:2);return
    case 'infect':s.grant(to,{sporeOwners:[...s.get(to).sporeOwners??[],a.ownHero]});return
    case 'revenge':{
      const ids=offerings(g),rows=[a.row(0),a.row(1)]
      let victim:number|undefined
      g.decisions.open({cards:ids.map((k,i)=>({...printedCreature(a,k),attack:a.power(k),health:a.shown[k],
        name:'№'+(rows[0].indexOf(ids[i])+1)+' · '+printedCreature(a,k).name})),
        action:'Принести в жертву',description:'Выберите союзника. Его атака определит урон.'},i=>{victim=ids[i]})
      return {name:card.name,cost,rows,continuation:true,resume:()=>{
        if(victim===undefined)return false
        const id=victim,power=a.power(id)
        victim=undefined
        a.destroy(id)
        return !a.shown[id]&&power+g.spellPower>0&&directedDamage(g,to,card.spell,power)
      }}
    }
  }
}
