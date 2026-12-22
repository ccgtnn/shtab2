import {rattleFlight} from '../animation/rattleFlight.ts'
import type {Circle} from '../scene/aim.ts'
import {impactAt,pulseDuration,type Aftermath} from './aftermath.ts'
import {manaBox,rivalCards} from './heroHud.ts'
import type {Board} from './layout.ts'
import type {Match} from './match.ts'
import {paintRattle,type Tone} from './rattlePaint.ts'

type Trigger=Aftermath['triggers'][number]
export function rattleCue(c:CanvasRenderingContext2D,b:Board,g:Match,seq:Aftermath,tr:Trigger,from:Circle){
  const {arena,field}=g,{effect,ally,done}=tr
  const age=seq.age-tr.start
  if(!done&&arena.closed)return
  const at=(id:number)=>field.points[seq.anchor(id)]
  const side=b.sides[ally?1:0]
  let to:Circle|undefined,tone:Tone='hurt',late=false
  if(typeof effect==='number')to=at(ally?arena.enemyHero:arena.ownHero)
  else switch(effect.kind){
    case 'random':case 'grantShield':case 'control':{
      const id=tr.recipient??tr.to
      if(id!==undefined)to=at(id)
      late=true
      tone=effect.kind==='random'?'hurt':effect.kind==='grantShield'?'shield':'control'
      break
    }
    case 'hero':
      to=at(ally?arena.ownHero:arena.enemyHero)
      tone=effect.step.action
      break
    case 'mana':{
      const box=manaBox(b,side)
      to={x:box.x,y:box.y,r:box.height*.46}
      tone='mana'
      break
    }
    case 'summon':tone='summon';break
    default:{
      const owner=effect.kind==='markReward'?effect.owner===arena.ownHero:ally
      const hand=b.sides[owner?1:0].top?rivalCards(b,1)[0]:b.cards[Math.floor(b.cards.length/2)]
      to={x:hand?.x??b.w/2,y:hand?.y??b.h-16,r:Math.min(26,from.r*.6)}
      tone='hand'
    }
  }
  const f=rattleFlight(from,to??from,age,impactAt,pulseDuration,late)
  if(f)paintRattle(c,f,tone,!to||to===from)
}
