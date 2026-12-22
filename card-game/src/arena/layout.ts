import {shelfSlots} from '../animation/handShelf.ts'
import {handArea,slots} from '../animation/handLayout.ts'
import {positions,layoutDefaults} from '../scene/layout.ts'
import {device,type Options} from './options.ts'
export {device,presets,read,type Options,type Device} from './options.ts'
export function fit(value:number,min:number,max:number){
  return Math.max(min,Math.min(max,value))
}
// Scale against available space, leaving headroom above the default setting.
function scaled(max:number,percent:number,limit:number){
  const base=max*.89
  return percent<=100?base*percent/100:base+(max-base)*(percent-100)/(limit-100)
}

export function board(w:number,h:number,s:Options,activeTop=false){
  const phone=device(w,h)==='phone',compact=s.kind==='C',flank=s.kind==='B'
  const rail=phone?0:Math.min(w*.145,h*.23)
  const area=handArea(w,h,phone,s.hand)
  const {columns}=area
  const rows=Math.max(1,Math.ceil(s.hand/columns))
  const bottom=Math.max(5,h*s.lift/100)
  const cardWidth=(rows:number)=>scaled(Math.min((w-16-(columns-1)*s.cardGap)/columns,h*(phone?.14:.19),
    (h*(compact?.28:.33)-s.lineGap*(rows-1))/(rows*1.28),phone?150:175),s.cards,115)
  const width=cardWidth(rows)
  const half=(Math.min(columns,s.hand)*(width+s.cardGap)-s.cardGap)/2
  const handX=fit(w*s.handX/100,-w/2+half+5,w/2-half-5)
  const cards=slots({...area,gap:s.cardGap,width,height:width*1.28},s.hand).map((p,i)=>({
    ...p,x:p.x+handX,y:p.y+9-bottom-(rows===2&&i<columns?s.lineGap-s.cardGap:0)
  }))
  // Keep one row reserved even after the final card leaves the hand.
  const end=(cards[0]?.y??h-width*.64-bottom)-width*.64-6
  const hand={...area,field:end,gap:s.cardGap,width,height:width*1.28}
  const top=Math.max(34,Math.min(74,h*(compact?.060:.088)))
  const bridge=phone?21:Math.min(31,h*.04)
  function lanes(length:number){
    const hero=Math.min(w*(phone?.112:.065),length*(compact?.096:.11),82)*s.hero/100
    const reserve=2*hero+bridge+Math.min(60,length*.17)
    const shift=Math.max(0,length/2-reserve)
    const offset=fit(h*s.center/100,-shift,shift)
    return {hero,mid:top+length/2+offset,room:Math.max(8,length/2-Math.abs(offset)-hero*2-bridge-9)}
  }
  const {hero,mid}=lanes(end-top)
  const field=w-rail*2-10
  // Reserve a full hand. Only phones stagger the seventh unit.
  // Only positions depend on the live counts, including the opponent's.
  const fullRows=phone?2:1
  const fullHeight=fullRows*cardWidth(fullRows)*1.28+(fullRows-1)*s.lineGap
  const fullEnd=h-bottom-fullHeight-6
  const full=lanes(fullEnd-top)
  // Reserve the bottom hero's glass orbs and the unit's lowest ready arrow.
  // Use full-hand geometry so adding a secret or drawing a card never resizes units.
  const crown=1.22,arrow=1.34,centre=1.08,pad=4
  const playerInset=h*Math.max(-1,s.playerY)/100
  const available=fullEnd-2+playerInset-full.mid-(1+crown)*full.hero-pad
  const offset=phone?s.zig/100:0
  const diagonal=Math.max(1,2*Math.sqrt(Math.max(0,1-offset*offset)))
  const spanAtCapacity=phone?Math.max(6*2.04,2+6*diagonal):7*2.04
  const limit=Math.min(full.room/(2+2*offset),Math.max(2,available/(arrow+centre+2*offset)),field/spanAtCapacity,h*.109,w*.15,135)
  const r=scaled(limit,s.unit,125)
  const sides=([1,0] as const).map(side=>{
    // Keep active-relative indices for commands and use screen coordinates for profiles.
    const logical=activeTop?(side?0:1):side
    const n=logical?s.foe:s.ally,sign=side?-1:1
    const shift=phone?w*.17:Math.max(0,Math.min(w*.17,w/2-rail-hero*3.95))
    const x=fit(w/2+(flank?sign*shift:0)+w*(side?s.enemyX:s.playerX)/100,hero,w-hero)
    const desiredY=(side?top+hero+2:end-hero-2)+h*(side?s.enemyY:s.playerY)/100
    const room=Math.max(8,(side?mid-top:end-mid)-hero*2-bridge-9)
    const stagger=phone&&n===7
    const zig=stagger?offset:0
    const minStep=r*(stagger?diagonal:2)
    const spread=fit((stagger?field/7:r*2.3)*s.pitch/100,minStep,(field-2*r)/Math.max(1,n-1))
    const depth=r*(1+zig)
    const distance=depth+(room-2*depth)*(s.gap-50)/100
    const points=positions(field,Math.max(h,field),n,side,phone,layoutDefaults)
    const center=points.reduce((sum,p)=>sum+p.y,0)/Math.max(1,n)
    const span=(n-1)/2*spread+r
    const rowX=fit(w/2+w*(side?s.enemiesX:s.alliesX)/100,span,w-span)
    const requested=mid+sign*(bridge+distance)+h*(side?s.enemiesY:s.alliesY)/100
    const inset=(side?1.05:crown)*hero+r*((side?1.12:arrow)+zig)+pad
    const inner=mid+sign*r*(centre+zig)
    const y=side?fit(desiredY,hero+2,Math.max(hero+2,inner-inset))
      :fit(desiredY,Math.min(end-hero-2,inner+inset),end-hero-2)
    const rowY=side?fit(requested,Math.min(y+inset,inner),inner)
      :fit(requested,inner,Math.max(inner,y-inset))
    const row=points.map((p,i)=>({
      x:rowX+(i-(n-1)/2)*spread,y:rowY+Math.sign(p.y-center)*r*zig,r
    }))
    return {side:logical,top:!!side,x,y,row}
  })
  if(activeTop)sides.reverse()
  return {activeTop,w,h,mid,hero,top,rail,phone,flank,compact,cards:shelfSlots(cards),hand,sides,settings:s}
}
export type Board=ReturnType<typeof board>
