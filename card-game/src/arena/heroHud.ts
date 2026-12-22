import {shelfRows} from '../animation/handShelf.ts'
import {fit,type Board} from './layout.ts'
export {crops,heroFace} from '../shared/heroFace.ts'

export function manaBox(b:Board,s:Board['sides'][number]){
  const {phone,hero,w,h,settings:o}=b
  const size=(phone?fit(w*.228,72,100):fit(hero*2.4,110,148))*o.mana/100
  // A full hand may span the lower corner. In that case use the space
  // immediately inside the deck, clear of both the cards and the hero.
  const last=shelfRows(b.cards,w).at(-1)
  const free=!last||last.right+size+28<w
  const corner=!phone&&!s.top&&free
  const deck=Math.min(b.rail*.48,hero*.96)*o.deck/100
  const inset=phone?5:corner?14:Math.max(64,b.rail/2+deck*.6+12)
  const power=heroSlot(b,s,'power')
  const space=w-inset-power.x-power.r-8
  const width=Math.min(w-8,size,!phone&&!s.top&&!corner&&b.flank?Math.max(90,space):w)
  const height=width*(phone?.69:.44)
  // The staggered phone profile keeps the open side of each off-centre hero.
  const x=phone&&b.flank?s.x+(s.top?1:-1)*w*.37:w-inset-width/2
  const y=phone?s.y:s.top?height/2+12:corner?h-height/2-14:s.y
  return {width,height,x:fit(x+w*o.manaX/100,width/2+4,w-width/2-4),
    y:fit(y+h*o.manaY/100,height/2+4,h-height/2-4)}
}

// Fit the rotated corners and the curve of the fan into the top margin.
// Phone profiles already include a one-percent vertical inset.
export function rivalCards(b:Board,n:number){
  const o=b.settings
  const pitch=.68*o.fan/100
  const width=Math.min((b.top-4)/1.85,b.w*.53/Math.max(1,1+(n-1)*pitch))*o.cover/100
  const half=Math.min(b.w/2,(1+(n-1)*pitch)*width/2)
  const x=fit(b.w*(.5+o.coverX/100),half,b.w-half)
  const y=fit(b.top*.55+b.h*(o.coverY-(b.phone?1:0))/100,width*.7,b.h-width*.7)
  return Array.from({length:n},(_,i)=>{
    const t=i-(n-1)/2
    return {x:x+t*width*pitch,y:y-Math.abs(t)*width*.035,width,angle:-t*.051*o.tilt/100}
  })
}

export function heroSlot(b:Board,side:Board['sides'][number],kind:'weapon'|'power'){
  const {w,h,hero,settings:o}=b
  const r=Math.min(w*.09,hero*.61,50)*o[kind]/100
  const dx=kind==='weapon'?-1:1
  const x=side.x+dx*(hero*(b.phone?1.11:1.2)+r)+w*(kind==='weapon'?o.weaponX:o.powerX)/100
  const y=side.y+h*(kind==='weapon'?o.weaponY:o.powerY)/100
  return {x:fit(x,r+3,w-r-3),y:fit(y,r+3,h-r-3),r}
}

export function deckPoint(b:Board,s:Board['sides'][number]){
  const {phone,w,h,flank,hero,settings:o}=b
  const width=Math.min(phone?w*.089:b.rail*.48,hero*.96)*o.deck/100
  const dx=phone?w*(flank&&s.top ? .918 : .082):w-b.rail*.5
  const rx=width*.6+3,ry=width*.75+9
  return {width,x:fit(dx+w*o.deckX/100,rx,w-rx),y:fit(s.y+h*o.deckY/100,ry,h-ry)}
}
