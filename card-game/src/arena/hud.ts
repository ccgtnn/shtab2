import type {Power} from './heroPower.ts'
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
function token(c:Pen,x:number,y:number,r:number,weapon:boolean,fire:HTMLImageElement,power?:Power){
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
  }else if(power?.kind==='armor'){
    line(c,[0,-23,19,-16,16,4,10,12,0,18,-10,12,-16,4,-19,-16,0,-23],'#a3dbff',1,true)
    line(c,[0,-18,14,-13,11,2,0,13,0,-18],'#3563a0',1,true)
  }else if(power?.kind==='heal'){
    glow(c,0,-2,28,'#32efae88')
    line(c,[-18,-3,18,-3],'#9effdc',11)
    line(c,[0,-21,0,15],'#9effdc',11)
  }else{
    c.save();c.clip();c.drawImage(fire,-35,-35,70,70);c.restore()
  }
  ring(c,31,'#765439',4);ring(c,32,gold,1.5);ring(c,28,'#ffe7ad88')
  if(power)label(c,0,26,String(power.cost),20,'white')
  c.restore()
}
export function powerSlot(b:Board,s:Board['sides'][number]){
  const o=b.settings,r=Math.min(b.w*.09,b.hero*.47,36)*o.power/100
  return {x:fit(s.x+1.51*b.hero+b.w*o.powerX/100,r+3,b.w-r-3),
    y:fit(s.y+b.h*o.powerY/100,r+3,b.h-r-3),r}
}
export function furniture(c:Pen,b:Board,s:Board['sides'][number],art:Art,remaining:number,player?:Player,ability?:Power){
  const {x,y,side}=s,{w,hero,phone,flank}=b
  const dir=flank&&!side?-1:1
  const o=b.settings
  const shiftX=(p:number,d:number,r:number)=>fit(p+w*d/100,r+3,w-r-3)
  const shiftY=(p:number,d:number,r:number)=>fit(p+b.h*d/100,r+3,b.h-r-3)
  if(ability){
    const pos=powerSlot(b,s)
    token(c,pos.x,pos.y,pos.r,false,art.fire,ability)
  }
  const baseX=phone?(flank?x+dir*w*.344:w*.121):x-hero*2.95

  const mana=player?.hand.mana??(side?3:remaining),max=player?.maximum??8
  const n=Math.min(10,w*.017,hero*.19)*o.mana/100
  const manaX=shiftX(baseX,o.manaX,n*4),manaY=shiftY(y,o.manaY,n*2)
  glow(c,manaX,manaY,5*n,'#007ad655')
  gem(c,manaX-2.35*n,manaY-.65*n,n*1.35,true)
  label(c,manaX+.86*n,manaY-.55*n,mana+'/'+max,Math.max(9,n*2.1),'#d3f6ff')
  for(let i=0;i<max;i++)gem(c,manaX+(i-(max-1)/2)*n*Math.min(.93,7.5/max),manaY+1.5*n,n*.46,i<mana)
  const d=Math.min(phone?w*.089:b.rail*.48,hero*.96)*o.deck/100
  const dx=phone?(dir===1?w*.918:w*.082):w-b.rail*.5
  c.save();c.translate(shiftX(dx,o.deckX,d*.6),shiftY(y,o.deckY,d*.75+6))
  for(let i=3;i>=0;i--){
    c.save();c.translate(-i*.7,i*1.7);back(c,d,d*1.38);c.restore()
  }
  label(c,0,0,player?String(player.remaining):side?'21':'19',Math.max(12,d*.41),'white')
  c.restore()
  if(!phone){
    label(c,x+2.95*hero,y,(player?.seat??side)?'Ирга':'Серафина',Math.min(18,hero*.34),side?'#ffb5ad':'#98f2f3')
  }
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
