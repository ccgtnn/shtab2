import type {Match} from './match.ts'
import {Aftermath} from './aftermath.ts'

// Non-projectile damage uses the same defenses and contact callbacks as strikes.
export function dealLoss(g:Match,id:number,amount:number,name:string){
  const {arena,states}=g
  const loss=states.damage(id,amount,arena.shown[id])
  states.absorb(id,loss)
  arena.hurt(id,loss.hp)
  const target=arena.hero(id)?(id===arena.ownHero?'наш герой':'вражеский герой'):arena.card(id)?.name
  g.history.step(name+' · '+target+' −'+loss.hp+' ОЗ'+(loss.armor?' · броня −'+loss.armor:''))
}

// Complete the outgoing player's death wave before seats, turn counters and hands change.
export function endWave(g:Match,ally:boolean,amount:number,name:string){
  const a=g.arena,rows=[a.row(0),a.row(1)],targets=rows[ally?1:0]
  for(const id of [...targets,ally?a.enemyHero:a.ownHero])dealLoss(g,id,amount,name)
  if(targets.some(id=>!a.shown[id])){
    new Aftermath(g,rows).advance(g,Number.MAX_SAFE_INTEGER)
    g.states.removeDead(a.shown)
    g.rowChanged()
  }
}
