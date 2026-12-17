import type {Style} from '../../animation/reaction.ts'

type Context=CanvasRenderingContext2D
export type Veil={cloakStyle:Style,cloakPower:number,cloakSpeed:number,transparency:number}

// The portrait layer is already on the canvas. Erase only its interior.
export function cloak(c:Context,source:HTMLCanvasElement,x:number,y:number,r:number,
  s:Veil,level:number,seconds:number){
  c.save()
  c.translate(x,y)
  c.scale(r,r)
  c.beginPath()
  c.arc(0,0,1,0,2*Math.PI)
  c.clip()
  c.globalCompositeOperation='destination-out'
  c.globalAlpha=level*s.transparency/100
  c.fillRect(-1,-1,2,2)
  c.globalCompositeOperation='source-over'
  veilLight(c,source,s,level,seconds)
  c.restore()
}

// The caller owns the clip and opacity of the portrait underneath.
export function veilLight(c:Context,source:HTMLCanvasElement,s:Veil,level:number,seconds:number){
  const t=seconds*s.cloakSpeed/100,power=s.cloakPower/100*level
  const silhouette=s.cloakStyle==='B'
  if(s.cloakStyle==='C'){
    const step=source.height/48
    for(let i=0;i<48;i++){
      const wave=Math.sin(i*.34+3*t)+.5*Math.sin(i*.83-5*t)
      c.globalAlpha=power*(.24+.17*wave/1.5)
      c.drawImage(source,0,i*step,source.width,step,.07*power*wave-1,i/24-1,2,1/24+.004)
    }
    for(let i=0;i<44;i++){
      const u=(i*.618+t*.29)%1
      c.globalAlpha=power*Math.sin(u*Math.PI)
      c.fillStyle=i%2?'#7effef':'#d0eaff'
      c.fillRect(Math.sin(i*7.3+u*.9),1-2*u,.014,.015+.036*u)
    }
  }else{
    if(silhouette){
      c.fillStyle='#100724'
      c.globalAlpha=.78*level
      c.fillRect(-1,-1,2,2)
    }
    c.globalCompositeOperation='screen'
    for(let i=0;i<12;i++){
      const angle=i*2.4+t*(i%2?.48:-.34)
      const cx=.8*Math.cos(angle),cy=.67*Math.sin(angle*1.3+t*.45)
      const fog=c.createRadialGradient(cx,cy,0,cx,cy,.44+.18*Math.sin(i+t))
      fog.addColorStop(0,silhouette?'#aa60ff':'#b3d3e8')
      fog.addColorStop(1,'transparent')
      c.globalAlpha=power*(.28+.14*Math.sin(i+2*t))
      c.fillStyle=fog
      c.fillRect(cx-.64,cy-.64,1.28,1.28)
    }
    if(silhouette){
      const a=(t%3)*2-1.7
      const glint=c.createLinearGradient(a-.2,0,a+.2,.16)
      glint.addColorStop(0,'transparent')
      glint.addColorStop(.5,'#eddaff')
      glint.addColorStop(1,'transparent')
      c.globalAlpha=.55*power
      c.fillStyle=glint
      c.fillRect(-1,-1,2,2)
    }
  }
}

export function criticalHealth(c:Context,x:number,y:number,r:number,power:number,time:number){
  c.save()
  c.globalAlpha=power/100*(.61+.27*Math.sin(time*3.6))
  c.strokeStyle='#a20c2b'
  c.shadowColor='#ff183c'
  c.shadowBlur=16
  c.lineWidth=r*.042
  c.beginPath()
  c.arc(x,y,r*.967,0,2*Math.PI)
  c.stroke()
  c.restore()
}
