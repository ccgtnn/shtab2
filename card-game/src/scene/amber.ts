export type Pen=CanvasRenderingContext2D
export const clamp=(u:number)=>Math.min(1,Math.max(0,u))
export function shine(c:Pen,x:number,y:number,r:number){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#ffeda8')
  g.addColorStop(.17,'#ffb01ab3')
  g.addColorStop(.48,'#ff65004a')
  g.addColorStop(1,'#ff620000')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function metal(c:Pen,w:number){
  const g=c.createLinearGradient(-w,0,w,0)
  ;['#572300','#fe9b14','#fff4b8','#b35a05','#5b2402','#ffcc5b'].forEach((s,i)=>g.addColorStop(i/5,s))
  return g
}
// Curved energy blade with a split bevel, hooked guard and wrapped grip. Tip at the origin.
export function knife(c:Pen){
  shine(c,0,.56,.81)
  c.fillStyle='#291308';c.fillRect(-.073,1.04,.146,.58)
  c.fillStyle=metal(c,.09)
  for(let i=0;i<5;i++)c.fillRect(-.086,1.19+i*.09,.172,.037)
  c.fillStyle=metal(c,.32)
  c.fill(new Path2D('M-.34 .89 Q0 1.24 .34 .89 L.28 1.14 L.13 1.1 L0 1.29 L-.13 1.1 L-.28 1.14Z'))
  c.fillStyle='#ff8400'
  c.fill(new Path2D('M0 0 Q-.29 .52 -.14 1.02 L0 1.11 L.15 1 Q-.02 .61 0 0'))
  c.fillStyle='#fff8c8'
  c.fill(new Path2D('M0 0 Q-.24 .57 -.12 1 L-.025 .91 Q-.12 .52 0 0 M0 .25 Q.03 .85 .13 .98 L.06 .95Z'))
  c.fillStyle='#753209'
  c.fill(new Path2D('M0 .53 L.055 .96 L0 1.06 L-.032 .97Z'))
  shine(c,0,1.1,.2)
}
export function parchment(c:Pen,t:number){
  const h=.73*clamp(t*4)*clamp((1-t)*4)
  c.translate(0,-.68-t*.42);c.rotate(-.17+.2*t)
  shine(c,0,0,1.42)
  const paper=c.createLinearGradient(0,-h,0,h)
  ;['#924106','#ffc551','#fff0ba','#ffc766','#8c3901'].forEach((s,i)=>paper.addColorStop(i/4,s))
  c.fillStyle=paper;c.fillRect(-.55,-h,1.1,h*2)
  for(const y of [-h,h]){
    c.save();c.translate(0,y);c.rotate(Math.PI/2)
    c.fillStyle=metal(c,.105);c.fillRect(-.105,-.68,.21,1.36)
    c.fillStyle='#602800'
    for(const k of [-.63,.56])c.fillRect(-.122,k,.244,.07)
    c.restore()
  }
  c.scale(1,h/.73)
  c.strokeStyle='#9a430d';c.lineWidth=.036
  c.strokeRect(-.44,-.55,.88,1.1)
  c.stroke(new Path2D('M0 -.44 L.27 0 L0 .44 L-.27 0Z M-.35 0 Q0 -.34 .35 0 Q0 .34 -.35 0 M0 -.2 V.2'))
  shine(c,0,0,.16+t*.22)
}
export function slash(c:Pen,t:number,angle:number){
  if(t<=0||t>=1)return
  c.save();c.rotate(angle)
  c.globalAlpha*=clamp((1-t)*1.6)
  const end=-1.65+3.4*clamp(t*4),tail=-1.65+2.62*t*t
  c.translate(tail,0);c.scale((end-tail)/3,t<.25?1:1-(t-.25)*1.2)
  c.fillStyle='#351705'
  c.fill(new Path2D('M0 0 Q1.4 -.54 3 0 Q1.4 -.07 0 0'))
  c.fillStyle='#ff8400'
  c.fill(new Path2D('M0 0 Q1.5 -.34 3 0 Q1.7 .25 0 0'))
  c.fillStyle='#fff5cc'
  c.fill(new Path2D('M0 0 Q1.5 -.2 3 0 Q1.4 .084 0 0'))
  shine(c,3,0,.51)
  c.restore()
}
