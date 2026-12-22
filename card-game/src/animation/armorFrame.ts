export const apex=210,landing=440
export const armorDuration=620

export function armorFrame(age:number,total:number,amount:number){
  const before=Math.max(0,total-amount)
  const rising=age<apex
  const t=(age-apex)/(rising?apex:landing-apex)
  const bounce=Math.min(1,Math.max(0,(age-landing)/140))
  const lift=age<landing?1-t*t:.12*4*bounce*(1-bounce)
  const pulse=Math.max(0,1-Math.abs(age-apex)/130)
  const flash=Math.max(0,1-Math.abs(age-landing)/150)
  return {
    value:rising?before:total,lift,flash,
    scale:(1+.19*lift+.13*pulse-.06*flash)*(before?1:Math.min(1,age/110))
  }
}
