// Native panning wins until a stationary hold has claimed this contact.
export function holdGesture(x:number,y:number){
  let phase:'pending'|'scroll'|'inspect'='pending'
  return {
    hold(){
      if(phase==='pending')phase='inspect'
      return phase==='inspect'
    },
    move(px:number,py:number){
      if(phase==='pending'&&Math.hypot(px-x,py-y)>7)phase='scroll'
      return phase
    },
  }
}
