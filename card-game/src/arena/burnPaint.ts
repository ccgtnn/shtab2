import {fireTiming} from '../animation/firePath.ts'
import {rebirthFire} from '../scene/rebirthFire.ts'
import type {Circle} from '../scene/aim.ts'
import type {Art} from './assets.ts'
import type {Match} from './match.ts'
import type {BurnHit} from './burning.ts'
import {damage} from './combat.ts'
import {projectileFx} from './fireball.ts'

type Pen=CanvasRenderingContext2D

// The number is the remaining stack, not damage after mitigation.
function marker(c:Pen,p:Circle,count:number){
  const r=Math.max(10,p.r*.265)
  c.save()
  c.translate(p.x+p.r*.59,p.y-p.r*.59)
  c.scale(r,r)
  const fire=c.createLinearGradient(0,-1.8,0,1)
  fire.addColorStop(0,'#fff6a1')
  fire.addColorStop(.4,'#ffad16')
  fire.addColorStop(.72,'#ff4f08')
  fire.addColorStop(1,'#a11504')
  c.beginPath()
  c.moveTo(-.2,-1.83)
  c.bezierCurveTo(.55,-1.55,.36,-.87,.67,-.62)
  c.quadraticCurveTo(.83,-.87,.76,-1.15)
  c.bezierCurveTo(1.48,-.19,1.07,.99,0,1)
  c.bezierCurveTo(-1.06,1,-1.37,.05,-.85,-1.05)
  c.quadraticCurveTo(-.82,-.72,-.62,-.6)
  c.bezierCurveTo(-.65,-1.12,-.04,-1.25,-.2,-1.83)
  c.closePath()
  c.shadowColor='#ff4400'
  c.shadowBlur=r*.55
  c.lineJoin='round'
  c.strokeStyle='#430e05';c.lineWidth=.2;c.stroke()
  c.shadowBlur=0
  c.fillStyle=fire;c.fill()
  c.strokeStyle='#ffdd79';c.lineWidth=.067;c.stroke()
  c.beginPath()
  c.arc(0,.15,.79,0,2*Math.PI)
  c.fillStyle='#571207';c.fill()
  c.font='900 1.34px Arial, sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle='#fff9e3'
  c.fillText(String(count),0,.21,1.45)
  c.restore()
}

const tail=fireTiming.fireball.tail
export function burnPaint(g:Match,art:Art,sound:()=>void){
  let live:(BurnHit&{anchor?:Circle})[]=[],age=0
  g.onBurn=hits=>{
    age=0
    live=hits.map(hit=>({...hit,anchor:g.field.points[hit.id]}))
  }
  return {
    get active(){return live.length>0},
    draw(c:Pen,dt:number){
      const {arena,field,states}=g
      // The pass dialog may redraw while paused. Start sound only on resume.
      if(live.length&&age===0&&dt>0)sound()
      for(const hit of live){
        const p=field.points[hit.id]??hit.anchor
        if(!p)continue
        hit.anchor=p
        const at={...p,r:p.r*.48}
        projectileFx(c,{kind:'fireball',head:at,charge:0,trail:[],age,impact:true,hit:{elapsed:0}},at,at,art)
        c.save()
        c.translate(p.x,p.y)
        rebirthFire(c,art.flames(),p.r*.69,.33+.67*age/tail,.54,()=>{})
        c.restore()
        damage(c,{...p,x:p.x-p.r*.18},0,age,'spell',hit.loss)
      }
      const painted=live.length>0
      if(painted){
        age+=Math.max(0,dt)
        if(age>=tail)live=[]
      }
      for(const id of [arena.ownHero,arena.enemyHero,...arena.row(0),...arena.row(1)]){
        const burn=states.get(id).burn,p=field.points[id]
        if(burn&&p)marker(c,p,burn)
      }
      return painted
    }
  }
}
