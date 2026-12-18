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
import {deckIds,custom,type CardId,type DeckId} from '../domain/catalog.ts'
import {editedCard,owners,type Edits} from '../domain/edits.ts'

// Keep the exact card objects registered with the renderer, once per built-in ID.
export function duelDeck(cards:readonly Card[]){
  const library=new Map(cards.map(card=>[card.cardId,card]))
  return deckIds.map(id=>library.get(id)!)
}

// Demo order and copy counts belong to the scenario, not the card library.
const demo:readonly DeckId[]=[
  'wanderer','steelGuard','fireball','voidHunter','spark','bolt','chain',
  'judgment','meteor','tempest','silence','silence','silence','silence',
  'ironWatch','gatekeeper','stoneGiant','spellStone','iceShard','eyra','healer',
  'sergeant','giantHunter','harvestGolem','gateSentinel','riftPredator','risenScout','sporeResonator',
  'packLeader','shellback','voidShard','ombrax','conductor',
]

export function catalog(edits:Edits={},trial?:CardId,requested?:string|null){
  const used=owners(edits)
  const deck=demo.map(id=>editedCard(id,edits,used))
  if(trial&&custom(trial))deck.push(editedCard(trial,edits,used))
  // A token trial must still work if its original summoner was redesigned.
  if(trial&&requested&&requested!==trial&&edits[trial]?.rules){
    const source=deck.find(c=>c.cardId===trial)
    const r=source?.kind==='creature'&&source.abilities?.rattle
    if(source?.kind==='creature'&&!(r&&typeof r==='object'&&r.kind==='summon'&&r.card.cardId===requested)){
      const original=editedCard(trial,{...edits,[trial]:{...edits[trial],rules:undefined}},used)
      if(original.kind==='creature')source.abilities={...source.abilities,rattle:original.abilities?.rattle}
    }
  }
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
    const practice={...trainingWeapon}
    deck.push(practice)
    preferred.add(practice)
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
        const options=library.filter(c=>c.kind==='spell'&&(c.school??'none')===s.school).sort((a,b)=>a.cost-b.cost)
        const count=Math.min(4,s.count+1)
        for(let i=0;i<count;i++){
          const helper=options[i]?{...options[i]}:{...editedCard('spark',{}),school:s.school,name:'Учебная искра · '+schools[s.school]}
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
      const helper=others.find(c=>c.kind==='creature'&&c.battlecry?.kind===kind)
      if(helper)preferred.add(helper)
    }
    if(e.when==='spellCast'){
      let spell=others.find(c=>c.kind==='spell'&&(!e.school||(c.school??'none')===e.school))
      if(!spell&&e.school){
        spell={...editedCard('spark',{},owners({})),school:e.school,name:'Учебная искра · '+schools[e.school]}
        deck.push(spell)
        others.push(spell)
      }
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

const trainingWeapon={kind:'weapon',cardId:'practice',art:'placeholder',name:'Учебный клинок',attack:2,durability:2,cost:1,description:''} as const
export function seedEquipment(g:Match,selected:Card){
  const rules=gearRules(selected.recipe)
  if(rules.some(s=>s.kind==='repair'||s.kind==='scrap'||s.kind==='rally')){
    g.gear.equip(0,trainingWeapon)
    g.gear.change(0,-1)
  }
  if(rules.some(s=>s.kind==='sabotage'))g.gear.equip(1,trainingWeapon)
  if(selected.kind==='weapon'&&rules.some(s=>s.kind==='excess'))g.arena.hurt(g.arena.row(1)[2],1)
}
