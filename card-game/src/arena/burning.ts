import type {Match} from './match.ts'
import type {CreatureStates} from '../domain/creatureStates.ts'

export function changeBurn(states:CreatureStates,id:number,delta:number){
  const state=states.get(id)
  if(delta>0&&state.barrier)return 0
  const before=state.burn??0
  const burn=Math.max(0,before+delta)
  if(before!==burn)states.grant(id,{burn})
  return Math.abs(burn-before)
}

export function tickBurn(g:Match,side:0|1){
  const {arena,states}=g
  const rows=[arena.row(0),arena.row(1)]
  const hero=side?arena.enemyHero:arena.ownHero
  const hits=[hero,...rows[side]].flatMap(id=>{
    const burn=states.get(id).burn
    return burn?[{id,burn,loss:states.damage(id,burn,arena.shown[id])}]:[]
  })
  if(!hits.length)return
  for(const {id,loss,burn} of hits){
    changeBurn(states,id,-1)
    states.absorb(id,loss)
    arena.hurt(id,loss.hp)
    const name=arena.card(id)?.name??(arena.hero(id)?'Герой':'Существо')
    g.history.step(name+' · горение '+burn+' · урон '+loss.hp+(loss.armor?' · броня −'+loss.armor:''))
  }
  return rows
}

export function burnMarkers(c:CanvasRenderingContext2D,g:Match){
  const {arena,field,states}=g
  for(const id of [arena.ownHero,arena.enemyHero,...arena.row(0),...arena.row(1)]){
    const burn=states.get(id).burn,p=field.points[id]
    if(!burn||!p)continue
    const r=Math.max(9,p.r*.22)
    c.save()
    c.translate(p.x+p.r*.59,p.y-p.r*.65)
    c.fillStyle='#541911'
    c.strokeStyle='#ffad49'
    c.lineWidth=1.5
    c.beginPath()
    c.arc(0,0,r,0,2*Math.PI)
    c.fill()
    c.stroke()
    c.fillStyle='#fff0ba'
    c.font='bold '+Math.round(r*1.28)+'px sans-serif'
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillText(String(burn),0,.5,r*1.7)
    c.restore()
  }
}
