import {clamp,grain,unroll} from '../animation/blades.ts'

export type Pen=CanvasRenderingContext2D
export type Atlas={relics:HTMLImageElement,sand:HTMLImageElement}
// Pixel bounds in the original 1254px sheets. The distributed WebPs are downsampled.
const crops={
  dagger:[9,5,611,607],knife:[637,615,617,639],ghost:[0,619,626,635],
  cut:[0,140,625,336],vortex:[633,0,621,616],burst:[0,628,625,626],wake:[631,632,623,622]
} as const
type Sprite=keyof typeof crops
function blit(c:Pen,img:HTMLImageElement,x:number,y:number,w:number,h:number,
  dx:number,dy:number,dw:number,dh:number){
  const k=img.naturalWidth/1254
  c.drawImage(img,x*k,y*k,w*k,h*k,dx,dy,dw,dh)
}
export function sprite(c:Pen,art:Atlas,key:Sprite,x:number,y:number,size:number,angle=0,opacity=1){
  if(size<=0||opacity<=0)return
  const [sx,sy,w,h]=crops[key],height=size*h/w
  const solid=key==='dagger'||key==='knife'||key==='ghost'
  c.save();c.translate(x,y);c.rotate(angle)
  if(!solid)c.globalCompositeOperation='screen'
  c.globalAlpha*=clamp(opacity)
  blit(c,solid?art.relics:art.sand,sx,sy,w,h,-size/2,-height/2,size,height)
  c.restore()
}
export function impact(c:Pen,art:Atlas,t:number,scale=1){
  if(t<0||t>=1)return
  c.save();c.scale(scale,scale)
  sprite(c,art,'burst',0,0,1.15+3.6*(1-Math.exp(-5*t)),t*.13,(1-t)**2)
  c.globalCompositeOperation='lighter'
  for(let i=0;i<38;i++){
    const p=grain(i,t)
    c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.globalAlpha*=p.light
    const s=.032+(i%5)*.011
    blit(c,art.sand,273,873,90,95,-s,-s*.4,s*2,s*.8)
    c.restore()
  }
  c.restore()
}
export function parchment(c:Pen,art:Atlas,t:number){
  const u=unroll(t),h=.69*u
  c.translate(0,-.5-.64*u-.13*t);c.rotate(-.21+.31*t)
  sprite(c,art,'vortex',0,0,3.4*u,t*2,.72)
  // Reveal the paper between the rollers without stretching the painted eye.
  if(h>0)blit(c,art.relics,678,302-203*u,540,406*u,-.96,-h,1.92,2*h)
  blit(c,art.relics,678,6,540,108,-.96,-h-.32,1.92,.38)
  blit(c,art.relics,678,490,540,108,-.96,h-.06,1.92,.38)
  sprite(c,art,'cut',0,-.05,2.8,0,Math.exp(-(((t-.44)*8)**2))*.88)
  impact(c,art,(t-.38)*1.7,.52)
}
