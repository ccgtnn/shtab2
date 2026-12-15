export const layoutDefaults={hero:140,maximum:82,rows:100,spacing:100,stats:100,health:125}
export type Layout=typeof layoutDefaults & {baseHeight?:number}

// On phones the two-row field is the reference for the fixed pixel caps.
// Width limits remain absolute so a full row always fits.
function expansion(h:number,settings:Layout){
  return settings.baseHeight?Math.max(1,h/settings.baseHeight):1
}

// Preserve the original outer bounds (152,157) used by safeBank during attacks.
export function badgeOffset(scale:number){
  const inset=54*Math.max(0,scale-1)
  return {x:98-inset,y:103-inset}
}

function heroSize(w:number,h:number,settings:Layout){
  // Reserve a diameter on each side for the two future hero controls.
  const r=Math.min(w/6,Math.min(h*.072,w*.13,62*expansion(h,settings))*settings.hero/100)
  const edge=Math.max(.081*h,.99*r+2)
  return {r,edge}
}

export function heroes(w:number,h:number,settings:Layout=layoutDefaults){
  const {r,edge}=heroSize(w,h,settings)
  return [edge,h-edge].map(y=>({x:w/2,y:y+r*.05,r}))
}

// Positions in CSS pixels. Index order is always the logical neighbour order.
export function positions(w:number,h:number,n:number,side:0|1,portrait=w<h,settings:Layout=layoutDefaults){
  if(!n)return []
  const stagger=n===7&&portrait
  const hero=heroSize(w,h,settings)
  // Reserve the entire targeting circle, including the hero pivot offset.
  const extent=stagger?2:1
  const outer=h/2-hero.edge-1.05*hero.r-2
  const inner=Math.min(23,h*.044)
  const cap=Math.min(67*expansion(h,settings),.131*h)*settings.maximum/100
  const fit=stagger?Math.min(.093*w,.064*h):.46*w/n
  const r=Math.max(0,Math.min(cap,fit,(outer-inner)/(2*extent)))
  const preferred=stagger?w*.129:Math.min(2.42*r,(w-2.2*r)/Math.max(1,n-1))
  const pitch=Math.min((w-2*r)/Math.max(1,n-1),
    Math.max(stagger?r:2*r,preferred*settings.spacing/100))
  const distance=Math.max(inner+extent*r,Math.min(outer-extent*r,h*.21*settings.rows/100))
  return Array.from({length:n},(_,i)=>({
    x:w/2+(i-(n-1)/2)*pitch,
    y:h/2+(side?-1:1)*(distance+(stagger?(i%2?1:-1)*r:0)),
    r,
  }))
}
