import {fireball} from './fireball.ts'
import {motion} from '../animation/motion.ts'
import {demise} from '../scene/creature/death.ts'
import {play as sound} from '../audio.ts'
import type {Art} from './assets.ts'
import type {Match} from './match.ts'
import type {Board} from './layout.ts'
import type {targeting} from './targeting.ts'
import type {Circle} from '../scene/aim.ts'

type Pen=CanvasRenderingContext2D
function damage(c:Pen,p:Circle,value:number,age:number){
  if(age<0||age>=510||!value)return
  const t=age/510
  c.save()
  c.translate(p.x,p.y)
  c.globalAlpha=Math.max(0,1-t*4)
  const glow=c.createRadialGradient(0,0,0,0,0,p.r*1.5)
  glow.addColorStop(0,'#fff4c9');glow.addColorStop(1,'#ff462000')
  c.fillStyle=glow;c.fillRect(-2*p.r,-2*p.r,4*p.r,4*p.r)
  c.globalAlpha=Math.min(1,4*(1-t))
  c.font='bold '+Math.max(18,p.r*.84)+'px Georgia'
  c.lineWidth=4;c.strokeStyle='#580c18';c.fillStyle='#fff3cb';c.textAlign='center'
  const y=p.r*(.22-t)
  c.strokeText('−'+value,0,y);c.fillText('−'+value,0,y)
  c.restore()
}

export function combat(b:Board,match:Match,actors:ReturnType<Art['portraits']>,aim:ReturnType<typeof targeting>,art:Art){
  const {arena,field}=match
  const deaths=new Map<number,ReturnType<typeof demise>>()
  const ids=[...match.ids(1),...match.ids(0)]
  return (c:Pen,t:number,dt:number,update:()=>void)=>{
    if(match.advance(dt,sound))update()
    const hit=match.strike?.hit
    const m=hit&&motion(field.points[hit.from],field.points[hit.to],hit)
    const shot=match.shot
    const age=m?.age??shot?.age??-1
    let active=!!shot||!!m||aim.selected!==undefined
    for(const side of b.sides){
      const enemy=side.side===1
      const pivot=enemy&&hit?.to===arena.enemyHero?m?.target:side
      const r=b.hero,x=pivot?.x??side.x,y=pivot?.y??side.y
      c.drawImage(actors.hero(side.side,arena.shown[enemy?arena.enemyHero:arena.ownHero]),x-r*1.26,y-r*1.26,2.52*r,2.52*r)
      if(enemy&&aim.selected!==undefined){
        c.save();c.strokeStyle=aim.target===arena.enemyHero?'#fff1a7':'#ff6557'
        c.lineWidth=3;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();c.restore()
      }
    }
    function draw(id:number){
      if(id===match.play.arriving||(age<0&&!arena.shown[id]))return
      const p=field.points[id],attacking=hit?.from===id
      const pose=attacking?m?.attacker:hit?.to===id?m?.target:undefined
      const scale=p.r/173*(attacking&&m?m.attacker.scale:1)
      c.save();c.translate(pose?.x??p.x,pose?.y??p.y);c.rotate(pose?.angle??0);c.scale(scale,scale)
      const ally=arena.friendly(id)
      const state=aim.selected===id?'chosen':!ally&&aim.selected!==undefined?(aim.target===id?'chosen':'target'):
        !ally||match.enemyTurn||attacking||arena.closed?'normal':arena.spent.has(id)?'spent':'ready'
      const layer=actors.unit(arena,id,state)
      if(!arena.shown[id]&&age>=0){
        if(!deaths.has(id))deaths.set(id,demise(layer,'A',85))
        deaths.get(id)!(c,Math.min(1,age/500),t,id)
      }else active=layer(c,t,id)||active
      c.restore()
    }
    for(const id of ids)if(id!==hit?.from)draw(id)
    if(hit&&m){
      draw(hit.from)
      damage(c,{...field.points[hit.from],...m.attacker},hit.counter,m.age)
      damage(c,field.points[hit.to],arena.power(hit.from),m.age)
    }
    if(shot){
      fireball(c,shot,field.points[arena.ownHero],field.points[shot.to],art)
      damage(c,field.points[shot.to],shot.damage,shot.age)
    }
    aim.draw(c)
    return active
  }
}
