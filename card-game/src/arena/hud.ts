import {manaBox} from './heroHud.ts'
import type {Match} from './match.ts'
import type {Player} from '../domain/duel.ts'
import {line,ring,glow,back,compass} from './table.ts'
import {fit,type Board} from './layout.ts'
import type {Art} from './assets.ts'
type Pen=CanvasRenderingContext2D
const gold='#f6d597'
function label(c:Pen,x:number,y:number,t:string,size:number,color=gold){
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color
  c.font='bold '+size+'px Georgia,serif'
  c.strokeStyle='#080815';c.lineWidth=3;c.lineJoin='round'
  c.strokeText(t,x,y);c.fillText(t,x,y)
}
function gem(c:Pen,x:number,y:number,r:number,on:boolean){
  c.save();c.translate(x,y);c.scale(r/9,r/9)
  line(c,[0,-11,8,0,0,11,-8,0,0,-11],on?'#0677d7':'#1f344d',1,true)
  if(on){
    line(c,[0,-10,0,3,-8,0],'#78ffff',1,true)
    line(c,[8,0,0,10,0,3],'#2441ae',1,true)
    line(c,[0,-10,8,0,0,3],'#30cbff',1,true)
  }
  line(c,[0,-11,8,0,0,11,-8,0,0,-11],on?'#b8faff':'#547088',1.1)
  c.restore()
}
function drawMana(c:Pen,box:ReturnType<typeof manaBox>,mana:number,max:number,phone:boolean){
  const {x,y,width,height}=box
  c.save()
  c.translate(x,y)
  const unit=width/(phone?94:152)
  c.scale(unit,unit)
  const w=width/unit/2,h=height/unit/2
  const plate=[-w+11,-h,w-11,-h,w,-h+11,w,h-11,w-11,h,-w+11,h,-w,h-11,-w,-h+11,-w+11,-h]
  const bg=c.createLinearGradient(0,-h,0,h)
  bg.addColorStop(0,'#183655ed');bg.addColorStop(.55,'#0a192ff5');bg.addColorStop(1,'#060e20ed')
  line(c,plate,'#658eb6',1)
  c.fillStyle=bg;c.fill()
  for(const side of [-1,1]){
    line(c,[side*(w-19),-h,side*(w-11),-h,side*w,-h+11,side*w,-h+16],'#e8cf93',1.4)
  }
  const top=phone?-12:-10
  const size=phone?21:27
  const gx=phone?-30:-43
  if(mana)glow(c,gx,top,phone?19:26,'#1ebaffaa')
  gem(c,gx,top,phone?9:13,mana>0)
  const left=String(mana),right=String(max)
  const measure=(text:string,n:number)=>{
    c.font='bold '+n+'px Georgia,serif'
    return c.measureText(text).width
  }
  const small=phone?15:20,gap=phone?13:18
  const a=measure(left,size),b=measure(right,small)
  const slash=(phone?10:14)+(a-b)/2
  label(c,slash-gap/2-a/2,top,left,size,mana?'#f0fcff':'#93abc2')
  line(c,[slash-3,top+size*.36,slash+3,top-size*.36],'#719ab9',1.4)
  label(c,slash+gap/2+b/2,top+1,right,small,'#9dc9e9')
  const step=phone?7.9:13.3
  for(let i=0;i<10;i++){
    const px=(i-4.5)*step+(i<5?-1.5:1.5)
    if(i>=max){
      const r=phone?1.35:2
      line(c,[px,16-r,px+r,16,px,16+r,px-r,16],'#506582',1,true)
      continue
    }
    if(i<mana)glow(c,px,16,step,'#008cfa80')
    gem(c,px,16,phone?3.55:5.5,i<mana)
  }
  c.restore()
}
function token(c:Pen,x:number,y:number,r:number,weapon:boolean,fire:HTMLImageElement){
  c.save();c.translate(x,y);c.scale(r/32,r/32)
  glow(c,0,0,44,weapon?'#86d7ff77':'#ffa74688')
  c.fillStyle='#101932';c.beginPath();c.arc(0,0,32,0,Math.PI*2);c.fill()
  if(weapon){
    // A silver blade and a warm gilded crossguard.
    c.rotate(.74)
    line(c,[0,-28,-7,-14,-5,9,5,9,7,-14,0,-28],'#c8ecff',1,true)
    line(c,[0,-26,5,-12,3,9,0,9],'#4d89be',1,true)
    line(c,[0,8,0,24],gold,5)
    line(c,[-15,6,-11,12,0,9,11,12,15,6],gold,4)
    c.rotate(-.74)
  }else{
    c.save();c.clip();c.drawImage(fire,-35,-35,70,70);c.restore()
  }
  ring(c,31,'#765439',4);ring(c,32,gold,1.5);ring(c,28,'#ffe7ad88')
  if(!weapon)label(c,0,26,'2',20,'white')
  c.restore()
}
export function furniture(c:Pen,b:Board,s:Board['sides'][number],art:Art,remaining:number,player?:Player){
  const {x,y,side}=s,{w,hero,phone,flank}=b
  const dir=flank&&!side?-1:1
  const o=b.settings
  const scale=Math.min(w*.09,hero*.47,36)
  const shiftX=(p:number,d:number,r:number)=>fit(p+w*d/100,r+3,w-r-3)
  const shiftY=(p:number,d:number,r:number)=>fit(p+b.h*d/100,r+3,b.h-r-3)
  const power=scale*o.power/100
  if(!player)token(c,shiftX(x+1.51*hero,o.powerX,power),shiftY(y,o.powerY,power),power,false,art.fire)
  const mana=player?.hand.mana??(side?3:remaining),max=player?.maximum??Math.max(8,mana)
  drawMana(c,manaBox(b,s),mana,max,phone)
  const d=Math.min(phone?w*.089:b.rail*.48,hero*.96)*o.deck/100
  const dx=phone?(dir===1?w*.918:w*.082):w-b.rail*.5
  c.save();c.translate(shiftX(dx,o.deckX,d*.6),shiftY(y,o.deckY,d*.75+6))
  for(let i=3;i>=0;i--){
    c.save();c.translate(-i*.7,i*1.7);back(c,d,d*1.38);c.restore()
  }
  label(c,0,0,player?String(player.remaining):side?'21':'19',Math.max(12,d*.41),'white')
  c.restore()
}
export function rivalHand(c:Pen,b:Board,n:number){
  const o=b.settings
  const pitch=.59*o.fan/100
  const width=Math.min(b.top*1.11,b.w*.53/Math.max(1,n*.59+.41))*o.cover/100
  const half=(1+(n-1)*pitch)*width/2
  const x=fit(b.w*(.5+o.coverX/100),Math.min(half,b.w/2),Math.max(b.w-half,b.w/2))
  const y=Math.max(-width*.35,b.top*.13+b.h*o.coverY/100)
  for(let i=0;i<n;i++){
    const t=i-(n-1)/2
    c.save();c.translate(x+t*width*pitch,y-Math.abs(t)*width*.035)
    c.rotate(-t*.051*o.tilt/100);back(c,width,width*1.4);c.restore()
  }
}
export function emblem(c:Pen,b:Board){
  if(b.phone||b.h<510)return
  c.save();c.translate(b.rail/2,46)
  ring(c,18,'#98753d');compass(c,25,gold);label(c,0,38,'VOIDBREAKERS',Math.min(14,b.rail*.1))
  label(c,0,55,'II',13);c.restore()
}

// Durability can change on contact without rebuilding the static table.
export function weaponHud(c:Pen,b:Board,g:Match,art:Art){
  const o=b.settings
  const r=Math.min(b.w*.09,b.hero*.47,36)*o.weapon/100
  for(const side of b.sides){
    const slot=g.gear.slot(g.gear.seat(g,!side.side))
    if(!slot&&(side.side||g.duel))continue
    const x=fit(side.x-1.51*b.hero+b.w*o.weaponX/100,r+3,b.w-r-3)
    const y=fit(side.y+b.h*o.weaponY/100,r+3,b.h-r-3)
    token(c,x,y,r,true,art.fire)
    if(slot){
      c.save()
      const size=Math.max(12,r*.82)
      label(c,x-r*.61,y+r*.64,String(slot.weapon.attack),size,'#ffe68a')
      label(c,x+r*.61,y+r*.64,String(slot.remaining),size,'#a8efff')
      c.restore()
    }
  }
}
