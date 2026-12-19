import {qualifiesDraw} from '../domain/effects/drawSearch.ts'
import {matchesPlay,type PlayFilter} from '../domain/effects/playHistory.ts'
import {gearRules} from '../domain/effects/equipment.ts'
import {belongs,deckFaction} from '../domain/effects/factionFilter.ts'
import type {Match} from './match.ts'
import {candidate} from './targets.ts'
import type {Filter} from '../domain/effects/model.ts'
import {matches} from '../domain/effects/filters.ts'
import {qualifies,type GraveEntry} from '../domain/effects/graveyard.ts'
import {schools} from '../domain/factions.ts'
import type {Card} from '../domain/cards.ts'
import {custom} from '../domain/catalog.ts'
import {originals} from '../release/library.ts'

export function trialCard(pool:readonly Card[],id:string|null){
  return id&&custom(id)?pool.find(c=>c.cardId===id):undefined
}

// A mixed opening hand for the free arena. Real duels use the two chosen decks.
export function arenaDeck(pool:readonly Card[],trial?:Card){
  const release=pool.filter(c=>c.cardId&&Object.hasOwn(originals,c.cardId)&&!c.token)
  const opening=[1,3,4,21,29,41,45,57,65,76].map(n=>'VB-B2000'+String(n).padStart(3,'0'))
  const first=opening.flatMap(id=>release.filter(c=>c.cardId===id))
  const deck=[...first,...release.filter(c=>!first.includes(c))]
  if(trial&&!deck.includes(trial))deck.push(trial)
  return deck
}

// Trial helpers share the renderer's deck, but never enter a regular duel.
export function trialSupport(deck:Card[],selected:Card,library:readonly Card[]=[]){
  const others=deck.filter(c=>c.cardId!==selected.cardId)
  const preferred=new Set<Card>()
  const recipe=selected.recipe
  const filters:PlayFilter[]=[]
  if(recipe?.version===3&&recipe.firstPrice)filters.push(recipe.firstPrice.filter)
  for(const e of recipe?.effects??[]){
    if(e.played)filters.push(e.played)
    for(const s of e.steps)if('previous' in s&&s.previous)filters.push(s.previous.filter)
  }
  // A trial of a faction-dependent listener should not consume its own discount.
  if(filters.some(f=>f==='foreign'||f==='own')&&selected.faction&&selected.faction!=='neutral'){
    for(const c of library){
      if(deckFaction(deck)===selected.faction)break
      if(c.faction===selected.faction&&c.cardId!==selected.cardId)deck.push(c)
    }
  }
  for(const filter of filters){
    const home=deckFaction(deck)
    const candidates=[...others,...library].filter(c=>c.cardId!==selected.cardId&&c.cost+selected.cost<=10&&matchesPlay(c,filter,home))
    const first=recipe?.version===3&&recipe.firstPrice
    const helper=candidates.find(c=>c.kind==='creature'&&!c.battlecry&&(!first||c.cost>=Math.abs(first.delta)))??candidates[0]
    if(!helper)continue
    preferred.add(helper)
    if(first){
      const next=candidates.find(c=>c.kind==='creature'&&c.cardId!==helper.cardId&&c.cost+Math.max(0,helper.cost+first.delta)+selected.cost<=10)
      if(next)preferred.add(next)
    }
    for(const c of preferred)if(!deck.includes(c))deck.push(c)
  }
  if(gearRules(selected.recipe).some(s=>s.kind==='scrap'||s.kind==='armed'||s.kind==='rally')){
    const practice=others.find(c=>c.kind==='weapon'&&c.cost+selected.cost<=10)
    if(practice)preferred.add(practice)
  }
  let wound=false
  for(const e of selected.recipe?.effects??[]){
    for(const s of e.steps){
      if(!('action' in s))continue
      if(s.action==='draw'&&s.target==='search'&&s.school==='distinct'){
        const used=new Set<keyof typeof schools>()
        for(const c of library){
          if(!c.school||used.has(c.school)||!qualifiesDraw(c,s,used))continue
          deck.push({...c})
          used.add(c.school)
          if(used.size>=s.amount)break
        }
      }
      if(s.action==='secret'){
        const bolt=library.find(c=>c.cardId==='VB-B2000041')
        if(bolt)for(const helper of [{...bolt},{...bolt}]){
          preferred.add(helper)
          deck.push(helper)
        }
      }
      if(s.action==='schoolPrice'){
        const options=library.filter(c=>c.cardId!==selected.cardId&&c.kind==='spell'&&(c.school??'none')===s.school).sort((a,b)=>a.cost-b.cost)
        const count=Math.min(4,s.count+1)
        for(let i=0;options.length&&i<count;i++){
          const source=options[i%options.length]
          const helper={...source}
          preferred.add(helper)
          deck.push(helper)
        }
      }
      const rule=s.action==='chooseCard'&&s.mode==='copy'?s.copy:s
      if(rule.action!=='copyCards'||!rule.bonus)continue
      const home=deckFaction(deck),filter=rule.bonus.faction
      const helper=others.find(c=>c.kind==='creature'&&c.cost+selected.cost<=10&&belongs(c,filter,home))
      if(helper)preferred.add(helper)
    }
    if(e.when==='allyHealed'||e.when==='allyFull'||e.steps.some(s=>'action' in s&&s.action==='mend'))wound=true
    if(e.when==='freezeEnemy'||e.when==='allyHealed'||e.when==='allyFull'){
      const kind=e.when==='freezeEnemy'?'freeze':'heal'
      const helper=others.find(c=>c.cost+selected.cost<=10&&(
        c.kind==='creature'&&c.battlecry?.kind===kind||
        c.recipe?.effects.some(e=>(e.when==='enter'||e.when==='play')&&e.steps.some(s=>
          'if' in s?s.else.some(t=>'action' in t&&t.action===kind):
          s.action===kind||kind==='heal'&&s.action==='sequence'&&s.steps.some(t=>t.op==='heal')))))
      if(helper)preferred.add(helper)
    }
    if(e.when==='spellCast'){
      const spell=others.find(c=>c.kind==='spell'&&(!e.school||(c.school??'none')===e.school))
      if(spell)preferred.add(spell)
    }
  }
  const woundHero=recipe?.effects.some(e=>e.when==='cardPlayed'&&e.steps.some(s=>'action' in s&&s.action==='heal'))
  return {wound,woundHero,hand:[...new Set([...preferred,...others])].slice(0,4)}
}

// Seed only the editor trial. Prefer distinct printed cards for different owners.
export function trialGraves(deck:readonly Card[],selected:Card,arena:{ownHero:number,enemyHero:number}){
  const entries:GraveEntry[]=[]
  for(const effect of selected.recipe?.effects??[])for(const step of effect.steps){
    if(!('grave' in step))continue
    const f=step.grave,hero=arena.ownHero
    if(entries.some(x=>qualifies(x,hero,f)))continue
    const owner=f.side==='enemy'?arena.enemyHero:hero
    const pool=deck.flatMap(card=>card.kind==='creature'&&card!==selected?[{owner,card}]:[])
      .filter(x=>qualifies(x,hero,f))
    const entry=pool.find(x=>entries.every(e=>e.card!==x.card))??pool[0]
    if(entry)entries.push(entry)
  }
  return entries
}

// The trial starts with two allies and four enemies. Prefer the usual second slot.
export function trialTarget(g:Match,f?:Filter){
  const row=g.arena.row(f?.side==='ally'?0:1)
  if(!f)return row[1]
  return [row[1],...row].find(id=>{
    const t=candidate(g,id)
    if(f.health==='wounded')t.hp--
    return t.hp>0&&matches(f,{...t,burning:!!f.burning,frozen:!!f.frozen})
  })??row[1]
}

export function seedEquipment(g:Match,selected:Card){
  const rules=gearRules(selected.recipe)
  const weapon=g.deck.find((c):c is Extract<Card,{kind:'weapon'}>=>c.kind==='weapon'&&c.durability>1)

  if(weapon&&rules.some(s=>s.kind==='repair'||s.kind==='scrap'||s.kind==='rally')){
    g.gear.equip(0,weapon)
    g.gear.change(0,-1)
  }
  if(weapon&&rules.some(s=>s.kind==='sabotage'))g.gear.equip(1,weapon)
  if(selected.kind==='weapon'&&rules.some(s=>s.kind==='excess'))g.arena.hurt(g.arena.row(1)[2],1)
}
