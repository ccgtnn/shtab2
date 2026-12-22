import {clamp,grain,scrollPose,unroll} from '../animation/blades.ts'

export type Pen=CanvasRenderingContext2D
export type Atlas={relics:HTMLImageElement,sand:HTMLImageElement}
// Bounds on the original 1254px paintings, before WebP downsampling.
const crops={
  phantom:[14,23,610,591],knife:[644,12,566,550],page:[48,652,536,600],
  runner:[627,680,626,548],arc:[21,12,420,605],rift:[627,184,627,292],
  smoke:[20,650,600,572],trail:[628,725,626,362]
} as const
type Sprite=keyof typeof crops
export function sprite(c:Pen,art:Atlas,key:Sprite,x:number,y:number,w:number,a=0,alpha=1){
  if(w<=0||alpha<=0)return
  const [sx,sy,sw,sh]=crops[key],h=w*sh/sw
  const ink=key==='phantom'||key==='knife'||key==='page'||key==='runner'
  const img=ink?art.relics:art.sand,k=img.naturalWidth/1254
  c.save();c.translate(x,y);c.rotate(a);c.globalAlpha*=clamp(alpha)
  c.drawImage(img,sx*k,sy*k,sw*k,sh*k,-w/2,-h/2,w,h)
  c.restore()
}
export function glow(c:Pen,x:number,y:number,r:number,light:number){
  if(light<=0||r<=0)return
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=clamp(light)
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#ffe49f');g.addColorStop(.17,'#f9b65f99')
  g.addColorStop(.52,'#dc96353d');g.addColorStop(1,'#9c5d2400')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
}
export function impact(c:Pen,t:number,scale=1){
  if(t<0||t>=1)return
  c.save();c.scale(scale,scale)
  glow(c,0,0,1.47,(1-t)**3)
  c.globalCompositeOperation='lighter'
  for(let i=0;i<28;i++){
    const p=grain(i,t)
    c.save();c.translate(p.x,p.y);c.rotate(p.angle)
    c.globalAlpha*=p.light;c.fillStyle=i%2?'#fff4ca':'#f8b240'
    const s=.046+(i%5)*.025
    c.beginPath();c.ellipse(0,0,s,.012,0,0,Math.PI*2);c.fill();c.restore()
  }
  c.restore()
}
export function parchment(c:Pen,art:Atlas,t:number){
  const u=unroll(t)
  glow(c,0,0,3.24,.72*u)
  sprite(c,art,'trail',0,0,4.9,-.42+.42*t,.48*u)
  for(let i=0;i<4;i++){
    const p=scrollPose(t,i)
    c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.scale(-p.side,1)
    sprite(c,art,'page',0,0,1.43,0,u)
    glow(c,0,.12,.94,u*(.27+.23*Math.cos(i+10*t)))
    c.restore()
  }
  // Floating calligraphy uses the same thin strokes as the unfurled pages.
  const marks=['M-.08 -.13 Q.19 -.15 -.04 .02 T.09 .13 M-.07 .07 L.05 .03',
    'M-.08 .05 L.06 -.09 L.01 .12 M-.06 -.08 L-.08 -.13',
    'M-.07 -.12 L.06 -.05 L-.04 .02 L.04 .12 M.08 .02 L.11 -.02']
  for(let i=0;i<9;i++){
    const v=(t+i*.37)%1,a=i*2.4+v*.38,r=1.18+v*1.14
    c.save();c.translate(r*Math.cos(a),r*Math.sin(a));c.rotate(.36*Math.sin(a))
    c.globalAlpha*=u*Math.sin(v*Math.PI)
    glow(c,0,0,.46,.8)
    c.globalCompositeOperation='lighter'
    c.strokeStyle='#ffdf8e';c.lineCap='round';c.lineWidth=.031
    c.stroke(new Path2D(marks[i%3]))
    c.restore()
  }
}
