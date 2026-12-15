type Marker={kind:'secret'|'quest',x:number,y:number,r:number}

// Leave the crown open for the crystal and the lower right arc for armor.
export function markers(s:{secrets:number,quest:boolean}){
  const list:Marker[]=[]
  for(const degrees of [-19,19,-40,40,-61].slice(0,s.secrets)){
    const angle=degrees*Math.PI/180
    list.push({kind:'secret',x:173*Math.sin(angle),y:-8-173*Math.cos(angle),r:26})
  }
  if(s.quest)list.push({kind:'quest',x:-142,y:-6,r:36})
  return list
}
