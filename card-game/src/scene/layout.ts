// Positions in CSS pixels. Index order is always the logical neighbour order.
export function positions(w:number, h:number, n:number, side:0|1, portrait=w<h) {
  const stagger = n === 7 && portrait
  const sign = side ? -1 : 1
  const r = Math.min(67, stagger ? Math.min(.093*w,.064*h) : Math.min(.131*h,.46*w/n))
  const pitch = stagger ? w*.129 : Math.min(2.42*r,(w-2.2*r)/Math.max(1,n-1))
  return Array.from({length:n},(_,i)=>({
    x:w/2+(i-(n-1)/2)*pitch,
    y:h/2+sign*(h*.21+(stagger?(i%2?1:-1)*r:0)),
    r,
  }))
}

export function heroes(w:number,h:number){
  const r=Math.min(h*.072,w*.13,62)
  return [.081,.919].map(f=>({x:w/2,y:h*f+r*.05,r}))
}
