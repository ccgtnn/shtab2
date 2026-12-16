import type {Pen} from '../../summon/stage.ts'

export type Sphere={divineMotion:'classic'|'pulse'|'orbit',divineDepth:number,divineGlow:number,divineSpeed:number}
export function sphereMotion(c:Pen,s:Sphere,t:number,level:number){
  const k=s.divineDepth/100
  if(s.divineMotion==='pulse'){
    const scale=1+.085*k*(.5-.5*Math.cos(t*2.25))
    c.scale(scale,scale)
  }
  if(s.divineMotion==='classic')c.rotate(.14*k*Math.sin(t*1.55))
  if(!level)return
  c.save()
  c.globalCompositeOperation='lighter'
  c.globalAlpha*=level
  if(s.divineGlow){
    const g=c.createRadialGradient(0,0,103,0,0,125)
    g.addColorStop(0,'#ffbf2100')
    g.addColorStop(.47,'rgba(255,185,41,'+s.divineGlow/160+')')
    g.addColorStop(1,'#ffb81100')
    c.fillStyle=g
    c.fillRect(-125,-125,250,250)
  }
  if(s.divineMotion==='orbit'){
    c.lineCap='round'
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3-t*1.7
      c.beginPath()
      c.arc(0,0,111,a,a+.18+.85*k)
      c.strokeStyle='#ffd55566'
      c.lineWidth=6
      c.stroke()
      c.strokeStyle='#ffefb9'
      c.lineWidth=2.1
      c.stroke()
    }
  }
  c.restore()
}
