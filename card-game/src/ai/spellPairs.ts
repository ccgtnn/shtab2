import type {Faction} from '../domain/factions.ts'
import type {Match} from '../arena/match.ts'
import {candidate} from '../arena/targets.ts'
import {effectFactor} from '../domain/auras.ts'
import type {Card} from '../domain/cards.ts'
import {matches,type Candidate} from '../domain/effects/filters.ts'
import type {Step} from '../domain/effects/model.ts'
import {matchesPlay} from '../domain/effects/playHistory.ts'
import {evaluate} from '../domain/effects/sequence.ts'

type Spell={card:Card,step:Step,cost:number,copies:number,start:number}
type Context={g:Match,hero:Candidate,bonus:number}

// Only deterministic, directed sequences. Neighbor effects miss a hero.
function directed(step:Step){
  if(!('action' in step)||step.action!=='sequence'||step.target!=='chosenCharacter')return
  const ops=step.steps.filter(s=>!s.scope||s.scope==='target')
  if(ops.some(s=>s.when)||ops.length>2)return
  return ops
}

export function detonation(step:Step,{g,hero,bonus}:Context,added=0){
  const ops=directed(step)
  if(!ops||ops[0]?.op!=='extinguish'||ops[1]?.op!=='damage')return 0
  const a=g.arena,burn=(g.states.get(a.ownHero).burn??0)+added
  if(!burn||'filter' in step&&step.filter&&!matches(step.filter,{...hero,burning:true}))return 0
  const remove=ops[0].amount,damage=ops[1].amount
  if(typeof remove==='number'||remove.from!=='burn'||typeof damage==='number'||damage.from!=='previous')return 0
  const values={burn,previous:0,hp:hero.hp,max:hero.max,missing:hero.max-hero.hp,base:a.baseHP[a.ownHero],
    frozen:hero.frozen,attack:0,armor:g.states.get(a.enemyHero).armor??0,enemies:a.row(0).length,allies:a.row(1).length}
  values.previous=Math.min(burn,evaluate(remove,values))
  return evaluate(damage,values)+bonus
}

function profile({step}:Spell){
  if(!('action' in step))return
  if(step.action==='damage'){
    if(step.target==='chosenUnit')return {hit:0,burn:0,unit:true}
    if(step.target==='chosenCharacter'||step.target==='allEnemies')return {hit:step.amount,burn:0}
  }
  if(step.action==='splash')return {hit:step.amount,burn:0}
  const ops=directed(step)
  if(!ops)return
  if(ops[0]?.op==='extinguish'&&ops[1]?.op==='damage')return {hit:0,burn:0,detonate:true}
  if(ops.some(s=>s.op!=='damage'&&s.op!=='burn'||typeof s.amount!=='number'))return
  const hit=ops.find(s=>s.op==='damage')?.amount,burn=ops.find(s=>s.op==='burn')?.amount
  if(hit||burn)return {hit:Number(hit??0),burn:Number(burn??0)}
}

function legalUnit(g:Match,step:Step){
  return g.arena.row(0).some(id=>{
    const s=g.states.get(id)
    return !s.cloak&&!s.ward&&!s.enemyWardOwners?.length&&
      (!('filter' in step)||!step.filter||matches(step.filter,{...candidate(g,id),ally:false}))
  })
}

// Both orders and every matching copy must refer to the same unordered pair.
function copyPairs(a:Spell,b:Spell){
  const edges=[]
  for(let x=a.start;x<a.start+a.copies;x++)for(let y=b.start;y<b.start+b.copies;y++){
    if(a!==b||x<y)edges.push((1<<x)|(1<<y))
  }
  return edges
}

export function spellPairs(spells:Spell[],mana:number,faction:Faction){
  const items=spells.flatMap(s=>{
    const p=profile(s)
    return p?[{...s,...p}]:[]
  })
  type Item=typeof items[number]
  const pairs:{first:Item,last:Item,cost:number,boosted:number,edges:number[]}[]=[]
  for(const first of items)for(const last of items){
    const cost=first.cost+last.cost
    if(cost>mana||first===last&&first.copies<2||first.detonate||last.unit)continue
    const previous='action' in last.step&&last.step.action==='damage'&&last.step.previous
    const boosted=previous&&matchesPlay(first.card,previous.filter,faction)?previous.amount:0
    if(first.unit&&!boosted||!first.hit&&!last.detonate&&!boosted||!last.hit&&!last.detonate)continue
    if(first.hit&&last.hit&&!previous&&first.start>last.start&&
      !('previous' in first.step)&&!('filter' in first.step)&&!('filter' in last.step))continue
    pairs.push({first,last,cost,boosted,edges:copyPairs(first,last)})
  }
  if(!pairs.length)return
  return (ctx:Context,life:number,board:number,available:(cost:number)=>number,costs:number[],defeat:number)=>{
    const {g,hero,bonus}=ctx,a=g.arena
    let winning:Set<number>|undefined
    for(const {first,last,cost,boosted,edges} of pairs){
      if(costs[first.start]===defeat||costs[last.start]===defeat)continue
      const initial=first.hit?first.hit+bonus:0
      if(!last.detonate&&initial+(boosted||last.hit)+bonus+board<life)continue
      if(first.unit){
        if(!legalUnit(g,first.step))continue
      }else if('filter' in first.step&&first.step.filter&&!matches(first.step.filter,hero))continue
      const added=first.burn?first.burn*effectFactor([a.row(0),a.row(1)],g.states,'burn',0):0
      if(!last.detonate&&'filter' in last.step&&last.step.filter){
        const hp=hero.hp-Math.max(0,initial-(g.states.get(a.ownHero).armor??0))
        if(!matches(last.step.filter,{...hero,hp,burning:!!added||hero.burning}))continue
      }
      const final=last.detonate?detonation(last.step,ctx,added):(boosted||last.hit)+bonus
      if(!final||initial+final+available(cost)<life)continue
      winning??=new Set<number>()
      for(const edge of edges)winning.add(edge)
    }
    return winning?[...winning]:undefined
  }
}
