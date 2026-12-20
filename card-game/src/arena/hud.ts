import {heroPower,powerCost} from './heroPower.ts'
import {manaBox,rivalCards,heroSlot} from './heroHud.ts'
import type {Match} from './match.ts'
import type {Player} from '../domain/duel.ts'
import {line,ring,glow,back,compass} from '../shared/cardBack.ts'
import type {Back} from '../shared/deckLook.ts'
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
function token(c:Pen,x:number,y:number,r:number,weapon:boolean,fire:HTMLImageElement,empty=false){
  c.save();c.translate(x,y);c.scale(r/32,r/32)
  if(!empty)glow(c,0,0,44,weapon?'#86d7ff77':'#ffa74688')
  c.fillStyle='#101932';c.beginPath();c.arc(0,0,32,0,Math.PI*2);c.fill()
  if(weapon){
    // A silver blade and a warm gilded crossguard.
    if(empty)c.globalAlpha=.34
    c.rotate(.74)
    line(c,[0,-28,-7,-14,-5,9,5,9,7,-14,0,-28],'#c8ecff',1,true)
    line(c,[0,-26,5,-12,3,9,0,9],'#4d89be',1,true)
    line(c,[0,8,0,24],gold,5)
    line(c,[-15,6,-11,12,0,9,11,12,15,6],gold,4)
    c.rotate(-.74)
    if(empty)c.globalAlpha=.65
  }else{
    c.save();c.clip();c.drawImage(fire,-35,-35,70,70);c.restore()
  }
  ring(c,31,'#765439',4);ring(c,32,gold,1.5);ring(c,28,'#ffe7ad88')
  if(!weapon)label(c,0,26,'2',20,'white')
  c.restore()
}
export function furniture(c:Pen,b:Board,s:Board['sides'][number],art:Art,remaining:number,player?:Player,cover?:Back){
  const {x,y,side}=s,{w,hero,phone,flank}=b
  const o=b.settings
  const shiftX=(p:number,d:number,r:number)=>fit(p+w*d/100,r+3,w-r-3)
  const shiftY=(p:number,d:number,r:number)=>fit(p+b.h*d/100,r+3,b.h-r-3)
  if(!player){
    const p=heroSlot(b,s,'power')
    token(c,p.x,p.y,p.r,false,art.fire)
  }
  const mana=player?.hand.mana??(side?3:remaining),max=player?.maximum??Math.max(8,mana)
  drawMana(c,manaBox(b,s),mana,max,phone)
  const d=Math.min(phone?w*.089:b.rail*.48,hero*.96)*o.deck/100
  const dx=phone?w*(flank ? .918 : .082):w-b.rail*.5
  c.save();c.translate(shiftX(dx,o.deckX,d*.6),shiftY(y,o.deckY,d*.75+6))
  for(let i=3;i>=0;i--){
    c.save();c.translate(-i*.7,i*1.7);back(c,d,d*1.38,cover);c.restore()
  }
  const r=Math.max(10,d*.36)
  const fill=c.createLinearGradient(0,-r,0,r)
  fill.addColorStop(0,'#292944')
  fill.addColorStop(1,'#080e20')
  c.beginPath();c.arc(0,0,r,0,Math.PI*2)
  c.fillStyle=fill;c.fill()
  c.strokeStyle='#d8b779';c.lineWidth=Math.max(1,d*.024);c.stroke()
  label(c,0,r*.06,player?String(player.remaining):side?'21':'19',r*1.09,'#fff3d6')
  c.restore()
}
export function rivalHand(c:Pen,b:Board,n:number,cover?:Back){
  for(const {x,y,width,angle} of rivalCards(b,n)){
    c.save();c.translate(x,y);c.rotate(angle);back(c,width,width*1.4,cover);c.restore()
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
  for(const side of b.sides){
    const player=side.side?g.duel?.rival:g.duel?.active
    if(player)powerIcon(c,heroSlot(b,side,'power'),player,!side.side,art,g.arena.room(0))
    const slot=g.gear.slot(g.gear.seat(g,!side.side))
    if(!slot&&side.side&&!g.duel)continue
    const {x,y,r}=heroSlot(b,side,'weapon')
    token(c,x,y,r,true,art.fire,!slot&&!!g.duel)
    if(slot){
      c.save()
      const size=Math.max(12,r*.82)
      label(c,x-r*.61,y+r*.64,String(slot.weapon.attack),size,'#ffe68a')
      label(c,x+r*.61,y+r*.64,String(slot.remaining),size,'#a8efff')
      c.restore()
    }
  }
}

function powerIcon(c:Pen,p:ReturnType<typeof heroSlot>,player:Player,active:boolean,art:Art,room:number){
  const power=heroPower(player.faction)
  const ready=power&&(power.kind!=='summon'||room>0)&&active&&!player.powerUsed&&player.hand.mana>=powerCost
  c.save()
  c.translate(p.x,p.y)
  c.scale(p.r/32,p.r/32)
  const tint=power?.kind==='heal'?'#78ffce':power?.kind==='armor'?'#8dd6ff':'#ffc361'
  if(ready)glow(c,0,0,50,tint+'bb')
  c.fillStyle='#091327'
  c.beginPath();c.arc(0,0,31,0,Math.PI*2);c.fill()
  c.save()
  c.clip()
  if(!ready)c.globalAlpha=player.powerUsed ? .28 : .65
  if(power?.kind==='damage')c.drawImage(art.fire,-34,-34,68,68)
  else if(power?.kind==='summon')c.drawImage(art.heroImages.get(power.art)!,-32,-32,64,64)
  else if(power?.kind==='armor'){
    const outline=[0,-22,19,-15,16,4,10,13,0,20,-10,13,-16,4,-19,-15,0,-22]
    line(c,outline,'#325485',1,true)
    line(c,[0,-21,18,-14,14,5,0,19],'#81bef6',1,true)
    line(c,outline,gold,3)
    line(c,[0,-12,6,-3,0,9,-6,-3],'#fff3cc',1,true)
  }else if(power?.kind==='heal'){
    glow(c,0,0,32,'#00eaa8')
    ring(c,18,tint,1.5)
    line(c,[0,-16,0,14],'#dcfff1',9)
    line(c,[-15,-1,15,-1],'#dcfff1',9)
  }else compass(c,20,'#98a3b2')
  c.restore()
  ring(c,31,'#7a5335',4);ring(c,32,ready?'#ffe196':'#b19470',2)
  ring(c,28,ready?tint:'#ffe7ad55')
  if(power){
    gem(c,0,26,13,!!ready)
    label(c,0,26,player.powerUsed?'✓':String(powerCost),20,'white')
  }
  c.restore()
}
