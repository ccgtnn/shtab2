// Smoothstep with a small late overshoot for positions only.
export function formationEase(t:number,inertia:number){
  const size=t*t*(3-2*t)
  return {size,position:size+inertia/100*10*t**4*(1-t)**2}
}
