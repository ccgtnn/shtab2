import type {Match} from '../arena/match.ts'
import {heroPower,powerCost} from '../arena/heroPower.ts'
import {candidate} from '../arena/targets.ts'
import {matches,type Candidate} from '../domain/effects/filters.ts'
import type {Step} from '../domain/effects/model.ts'
import {attackHits} from './defense.ts'
import {type replies,strongest,threat} from './spellRisk.ts'

function targeted(s:Step,c:Candidate,bonus:number):number{
  if('if' in s){
    if(s.if!=='matches'||s.filter&&!matches(s.filter,c))return 0
    const branch=matches(s.test,c)?s.then:s.else
    return branch.length?targeted(branch[0],c,bonus):0
  }
  if(s.target!=='chosenUnit'&&s.target!=='chosenCharacter')return 0
  if('filter' in s&&s.filter&&!matches(s.filter,c))return 0
  switch(s.action){
    case 'destroy':case 'destroySpawn':case 'destroyShuffle':return Infinity
    case 'damage':case 'damageChoice':case 'splash':return s.amount+bonus
    case 'sequence':return threat(s,c,bonus).face??0
    default:return 0
  }
}

// Group buffs depend on the number of survivors. A targeted buff depends
// on the remaining health and shield of its one recipient.
type Reward=number|((durability:number,shield:boolean)=>number)
type Hit={damage:number,poison:boolean}
type Body={hp:number,shield:boolean,rebirth:boolean,guard:boolean,hidden:boolean,key:boolean}
function hit(u:Body,damage:number,poison=false){
  if(u.shield&&damage!==Infinity){u.shield=false;return}
  u.hp=poison?0:u.hp-damage
  if(u.hp<=0&&u.rebirth){
    u.hp=1
    u.shield=u.rebirth=false
  }
}

// Spend each visible hit once. Clear guards first, then focus fragile
// recipients. This is a greedy reply, without combat triggers or retaliation.
function payoff(row:Body[],hits:Hit[],attack:Reward){
  for(const {damage,poison} of hits){
    let target:Body|undefined
    for(const u of row){
      if(u.hp<=0||u.hidden||(!u.guard&&!u.key))continue
      if(!target||(u.guard!==target.guard?u.guard:u.key!==target.key?u.key:u.hp<target.hp))target=u
    }
    if(!target)break
    hit(target,damage,poison)
  }
  if(typeof attack==='function'){
    const target=row.find(u=>u.key)
    return target&&target.hp>0?attack(target.hp,target.shield):0
  }
  const count=row.filter(u=>u.key&&u.hp>0).length
  return count<2?0:Math.min(3,count*attack*.45)
}

export function survival(g:Match,targets:number[],attack:Reward,{profiles,mana,seen=0}:ReturnType<typeof replies>){
  const a=g.arena,foe=g.duel!.rival
  const units=a.row(0).map(id=>{
    const s=a.effective(id)
    const c={...candidate(g,id),ally:false,power:a.power(id,'afterTurn')}
    const body={hp:c.hp+(s.armor??0),shield:!!s.divine,rebirth:!!s.rebirth,
      guard:!!s.taunt,hidden:!!s.cloak,key:targets.includes(id)}
    return {body,c,selectable:!s.cloak&&!s.ward&&!s.enemyWardOwners?.length}
  })
  const copy=()=>units.map(u=>({...u.body}))
  const power=mana>=powerCost?heroPower(foe.faction):undefined
  function attacks(usePower:boolean){
    const hits:Hit[]=[]
    attackHits(g,usePower?power:undefined,(n,toxic)=>hits.push({damage:n,poison:toxic}))
    return hits.sort((x,y)=>Number(x.poison)-Number(y.poison)||x.damage-y.damage)
  }
  const full=attacks(true)
  let basic:Hit[]|undefined
  function value(row:Body[],cost:number){
    if(!power)return payoff(row,full,attack)
    if(mana-cost<powerCost)return payoff(row,basic??=attacks(false),attack)
    if(power.kind!=='damage')return payoff(row,full,attack)
    let best=Infinity
    for(const [i,u] of units.entries()){
      if(!u.selectable||row[i].hp<=0)continue
      const line=row.map(b=>({...b}))
      hit(line[i],power.amount)
      best=Math.min(best,payoff(line,full,attack))
    }
    return best===Infinity?payoff(row,full,attack):best
  }
  const base=value(copy(),0)
  if(!base)return 0
  const bonus=a.row(1).reduce((n,id)=>n+(g.states.get(id).spellPower??0),0)
  const life=a.shown[a.enemyHero]+(g.states.get(a.enemyHero).armor??0)
  let discount=0
  for(const {weight,spells,known=0} of profiles){
    let floor=0
    const costs:number[]=[]
    for(const [index,card] of spells.entries()){
      const step=card.recipe?.effects.find(e=>e.when==='play')?.steps[0]
      if(!step)continue
      const {sweep}=threat(step,units[0].c,bonus)
      let result=base
      if(sweep){
        if((sweep.self??0)>=life)continue
        const row=copy()
        units.forEach(({c},i)=>{
          if(!sweep.filter||matches(sweep.filter,c))hit(row[i],sweep.damage??Infinity)
        })
        result=value(row,card.cost)
      }else for(const [i,u] of units.entries()){
        if(!u.selectable||!u.body.key&&!u.body.guard)continue
        const damage=targeted(step,u.c,bonus)
        if(!damage)continue
        const row=copy()
        hit(row[i],damage)
        result=Math.min(result,value(row,card.cost))
        if(!result)break
      }
      if(index<known)floor=Math.max(floor,base-result)
      else if(result<base)costs.push(base-result)
    }
    // Only the incremental loss of the future buff, never board value.
    discount+=weight*strongest(costs,foe,seen,floor)
  }
  return Math.max(0,base-discount)
}
