import type {Seal} from '../animation/spellCue.ts'

export type Pen=CanvasRenderingContext2D
export const hues={
  arcanum:['#6130df','#bf88ff','#fff0ff'],sun:['#f34908','#ffab16','#fffad2'],
  legions:['#9e0620','#ff3d29','#ffe4a4'],college:['#1849ee','#21baff','#ddffff'],
  cult:['#5600b8','#d02dff','#ffcafa'],growth:['#007746','#35ed88','#fff9a3'],
  mirage:['#d0374d','#ff9841','#fff3c9'],flawless:['#1169be','#42fce3','#ffffff']
}
export function haze(c:Pen,x:number,y:number,r:number,hue:string,alpha:number){
  c.save()
  c.globalAlpha*=alpha
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,hue);g.addColorStop(.35,hue+'85');g.addColorStop(1,hue+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  c.restore()
}
export function glint(c:Pen,x:number,y:number,r:number,hue:string){
  c.save()
  c.translate(x,y)
  c.fillStyle=hue
  c.beginPath()
  for(let i=0;i<4;i++){
    c.moveTo(0,-r);c.quadraticCurveTo(0,0,r,0);c.lineTo(0,0)
    c.rotate(Math.PI/2)
  }
  c.fill();c.restore()
}

// Closed-form trajectories keep each spark in place on pause and resize.
export function sparks(c:Pen,s:Seal){
  const [,light,hot]=hues[s.home]
  c.save()
  c.globalCompositeOperation='lighter'
  for(let i=0;i<44;i++){
    const seed=(i*17%47)/47
    const t=(s.u*1.22+seed)%1
    const a=(i%2?1:-1)*(.16+1.04*((i*13)%43)/43)
    const d=83+t*(75+seed*82)
    const x=Math.sin(a)*d+Math.sin(i+6*t)*12
    const y=-Math.cos(a)*d
    const size=Math.sin(t*Math.PI)*(1+seed*2.1)
    c.fillStyle=i%3?light:hot
    if(i%6===0){
      haze(c,x,y,14,light,.5)
      glint(c,x,y,size*4,hot)
    }else{
      c.beginPath();c.ellipse(x,y,size*.62,size*(1+s.flash*3),a,0,Math.PI*2);c.fill()
    }
  }
  c.restore()
}
