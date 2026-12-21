import type {Match} from '../arena/match.ts'
import {heroPower,powerCost} from '../arena/heroPower.ts'
import {effectFactor} from '../domain/auras.ts'
import {observe} from './simulator.ts'

// Only unusual boards need a copy. Let the existing rules expire stat changes
// and return borrowed units without passing the turn, drawing or firing triggers.
export function projected(g:Match){
  const a=g.arena
  if(!a.hasBorrowed&&![...a.row(0),...a.row(1)].some(id=>
    g.states.get(id).deltas?.some(d=>d.duration==='turn'||d.duration==='nextStart'&&d.owner===a.enemyHero)))return g
  const copy=observe(g)
  copy.states.endTurn([a.ownHero,...a.row(0)])
  copy.arena.returnControl()
  copy.states.beginTurn(a.enemyHero)
  return copy
}

// Cheapest subset of whole hits that covers visible guard health. Pooling
// guards overestimates what can get through. Bound work even for huge buffs.
function blocked(hits:number[],health:number){
  if(!health||!hits.length)return 0
  const total=hits.reduce((n,x)=>n+x,0)
  if(total<=health)return total
  if(health>100)return health
  const sums=new Uint8Array(health)
  sums[0]=1
  let cost=total
  for(const hit of hits)for(let n=health-1;n>=0;n--)if(sums[n]){
    if(n+hit>=health)cost=Math.min(cost,n+hit)
    else sums[n+hit]=1
  }
  return cost
}

const burn=(g:Match,amount:number)=>amount*effectFactor([g.arena.row(0),g.arena.row(1)],g.states,'burnDamage',1)

export function afterBurn(g:Match,id:number){
  const s=g.arena.effective(id)
  const loss=s.burn&&!s.divine?Math.max(0,burn(g,s.burn)-(s.armor??0)):0
  return g.arena.shown[id]-loss
}

type Boost=(id:number,attack:number)=>number

export function attackHits(g:Match,power:ReturnType<typeof heroPower>,hit:(damage:number,poison:boolean)=>void,boost?:Boost,heroBonus=0){
  const a=g.arena,enemy=g.states.get(a.enemyHero)
  if(!enemy.freeze){
    let attack=a.power(a.enemyHero,'afterTurn')
    if(power?.kind==='boost')attack+=power.amount
    if(power?.kind==='equip')attack=Math.max(attack,power.amount)
    attack+=heroBonus
    if(attack>0)hit(attack,false)
  }
  for(const id of a.row(1)){
    const s=a.effective(id)
    if(s.freeze)continue
    if(s.burn&&afterBurn(g,id)<=0)continue
    const base=a.power(id,'afterTurn')
    const damage=boost?boost(id,base):base
    if(!damage)continue
    const count=(s.windfury?2:1)-Number(!!s.skipAttack)
    for(let i=0;i<count;i++)hit(damage,!!s.poison)
  }
}

// A public-board estimate, never a proof of defeat. No rival hand, pile
// contents, random samples or simulated responses from unseen cards.
export function incoming(source:Match,mana=source.duel!.rival.maximum+1){
  return projectedDamage(projected(source),mana)
}

export function projectedDamage(g:Match,mana:number,boost?:Boost,heroBonus=0){
  const a=g.arena,rival=g.duel!.rival
  if(g.states.protectedHeroes.has(a.ownHero))return 0
  const enemy=g.states.get(a.enemyHero)
  if(!g.states.protectedHeroes.has(a.enemyHero)){
    const fatigue=rival.remaining?0:rival.fatigue+1
    const fire=enemy.burn&&(!enemy.divine||fatigue)?burn(g,enemy.burn):0
    if((enemy.divine?0:fatigue)+fire>=a.shown[a.enemyHero]+(enemy.armor??0))return 0
  }
  const power=mana>=powerCost?heroPower(rival.faction):undefined
  const direct=power?.kind==='shoot'||power?.kind==='damage'?power.amount:0
  const hits:number[]=[]
  let poison=0
  attackHits(g,power,(damage,toxic)=>{hits.push(damage);if(toxic)poison++},boost,heroBonus)
  const guards:number[]=[]
  let shields=0
  for(const id of a.row(0)){
    const s=g.states.get(id)
    if(!s.taunt||s.cloak)continue
    guards.push(a.shown[id]+(s.armor??0))
    if(s.divine)shields++
    if(s.rebirth)guards.push(1)
  }
  if(!guards.length)return hits.reduce((sum,x)=>sum+x,direct)
  // A targeted ping can break a shield or finish a guard. A face-only
  // power bypasses the guard row even when no attack gets through.
  if(power?.kind==='damage')hits.push(direct)
  hits.sort((a,b)=>a-b)
  hits.splice(0,shields)
  guards.sort((a,b)=>b-a)
  const health=guards.reduce((sum,hp,i)=>sum+(i<poison?1:hp),0)
  const attacks=hits.reduce((sum,x)=>sum+x,0)
  const minimum=hits.slice(0,guards.length).reduce((sum,x)=>sum+x,0)
  const through=attacks-Math.max(minimum,blocked(hits,health))
  if(power?.kind==='damage')return Math.max(direct,through)
  return through+direct
}

export function exposed(g:Match,damage=incoming(g)){
  const hero=g.arena.ownHero
  return damage>=g.arena.shown[hero]+(g.states.get(hero).armor??0)
}
