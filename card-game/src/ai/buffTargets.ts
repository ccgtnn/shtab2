import type {Match} from '../arena/match.ts'
import {candidate} from '../arena/targets.ts'
import {effectFactor} from '../domain/auras.ts'
import {matches,selectedStep} from '../domain/effects/filters.ts'
import {attackGain} from './disruption.ts'
import type {replies} from './spellRisk.ts'
import {survival} from './survival.ts'

// A single finishing spell, optionally preceded by a health increase.
// Only keep actual hand instances, never a forecast draw.
export function buffTargets(source:Match,options:ReturnType<typeof replies>){
  const cards=source.hand.cards.flatMap(({id,card})=>{
    if(card.kind!=='spell')return []
    const step=selectedStep(card.recipe)
    if(!step||!('action' in step)||step.target!=='chosenUnit'&&step.target!=='chosenCharacter')return []
    const gain=attackGain(step)
    if(!gain&&step.action!=='setAttack'&&step.action!=='health')return []
    return [{id,card,step,gain,filter:'filter' in step?step.filter:undefined}]
  })
  if(!cards.some(c=>c.gain||c.step.action==='setAttack'))return
  return (g:Match)=>{
    const a=g.arena,mana=Math.min(10,g.duel!.active.maximum+1)
    const ready=cards.filter(c=>g.hand.cards.some(item=>item.id===c.id)&&g.hand.cost(c.card)<=mana)
    if(!ready.some(c=>c.gain||c.step.action==='setAttack'))return 0
    const enemy=g.states.get(a.enemyHero)
    const life=a.shown[a.enemyHero]+(enemy.armor??0)
    const open=!enemy.divine&&!g.states.protectedHeroes.has(a.enemyHero)&&g.states.allows(a.enemyHero,a.row(1),true)
    let best=0
    for(const id of a.row(0)){
      const state=a.effective(id)
      if(state.ward)continue
      const power=a.power(id,'afterTurn'),hits=state.windfury?2:1
      if(power*hits>=life&&open)continue
      const target={...candidate(g,id),power,frozen:false}
      const burn=state.burn?state.burn*effectFactor([a.row(0),a.row(1)],g.states,'burnDamage',0):0
      function reward(durability:number,shield:boolean){
        // Damage consumes armor before health. Armor itself never converts.
        const hp=Math.min(target.hp,durability-(shield?0:burn))
        if(hp<=0)return 0
        let next=power
        for(const {card,step,gain,filter} of ready){
          if(step.action==='health')continue
          if(!filter||matches(filter,{...target,hp})){
            next=Math.max(next,step.action==='setAttack'?(step.from==='hp'?hp:target.max):power+gain)
          }
          if(step.action!=='setAttack')continue
          for(const prep of ready){
            if(prep.step.action!=='health'||g.hand.cost(prep.card)+g.hand.cost(card)>mana)continue
            if(prep.filter&&!matches(prep.filter,{...target,hp}))continue
            const extra=prep.step.amount
            if(filter&&!matches(filter,{...target,hp:hp+extra,max:target.max+extra}))continue
            next=Math.max(next,(step.from==='hp'?hp:target.max)+extra)
          }
        }
        if(next<=power)return 0
        const finish=open&&power*hits<life&&next*hits>=life
        return Math.min(3,(next-power)*hits*.45)+(finish?3:0)
      }
      const shield=!!state.divine
      if(reward(target.hp+(state.armor??0),shield)<=best)continue
      best=Math.max(best,survival(g,[id],reward,options))
    }
    return best
  }
}
