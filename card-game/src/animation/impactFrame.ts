// Sample the existing combat clock. Units are logical pixels and milliseconds.
export function impactFrame(radius:number,age:number,hp:number,armor:number,blocked=false){
  if(age<0||age>=510||(!hp&&!armor&&!blocked))return
  const t=age/510,p=Math.min(1,age/125)
  const pop=1-.32*(1-p)**3+.1*Math.sin(p*Math.PI)
  const size=Math.min(radius*.9,Math.max(17,Math.min(32,radius*.64)))*pop
  const y=-radius*(.06+.43*t+.36*t*t)
  const marks=[]
  if(armor||blocked)marks.push({armor:true,value:armor,y:hp?-size*.86:0})
  if(hp)marks.push({armor:false,value:hp,y:armor?size*.86:0})
  return {size,y,marks,alpha:Math.min(1,(1-t)*4),flash:Math.max(0,1-age/150)}
}
