type Point = {x:number,y:number}
export function arrow(origin:Point & {r:number},end:Point & {r?:number}){
  const dx=end.x-origin.x,dy=end.y-origin.y
  const distance=Math.hypot(dx,dy)
  const length=distance-origin.r-(end.r??0)
  if(length<10)return null
  const x=dx/distance,y=dy/distance
  const start={x:origin.x+x*origin.r,y:origin.y+y*origin.r}
  const tip={x:end.x-x*(end.r??0),y:end.y-y*(end.r??0)}
  const head=Math.min(24,length*.55)
  const wing=(side:number)=>({
    x:tip.x-head*x+side*y*head*.56,
    y:tip.y-head*y-side*x*head*.56,
  })
  return {start,tip,left:wing(1),right:wing(-1),base:{x:tip.x-x*head*.72,y:tip.y-y*head*.72}}
}

export type Aim = {screen:Point,cursor:Point,id:number}

// Compare screen coordinates so camera shake and reflow never count as input.
// Keep the last accepted sample as the anchor, even for a slow drag.
export function aimAt(previous:Aim|undefined,screen:Point,cursor:Point,
  hitTest:(point:Point)=>number,tolerance:number):Aim{
  if(previous && Math.hypot(screen.x-previous.screen.x,screen.y-previous.screen.y)<tolerance)
    return previous
  return {screen,cursor,id:hitTest(cursor)}
}
