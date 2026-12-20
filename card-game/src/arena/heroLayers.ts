import type {DeckLook} from '../shared/deckLook.ts'

type Portrait={
  quests?:readonly import('../domain/quests.ts').Objective[]
  face:string,changing?:boolean,frame?:DeckLook['frame'],hp:number,baseHP:number,armor:number,
  freeze:boolean,attack:number,secrets:number,burning:boolean
}

// A local player can occupy either side. A new duel owns new player objects.
export function heroLayers<T>(render:(side:number,state:Portrait)=>T){
  const players=new WeakMap<object,{state:Portrait,layer:T}[]>()
  return (player:object,side:number,state:Portrait)=>{
    let sides=players.get(player)
    if(!sides){
      sides=[]
      players.set(player,sides)
    }
    const entry=sides[side]
    const old=entry?.state
    if(old&&old.quests===state.quests&&old.face===state.face&&old.changing===state.changing&&old.frame===state.frame&&old.hp===state.hp&&
      old.baseHP===state.baseHP&&old.armor===state.armor&&old.freeze===state.freeze&&
      old.attack===state.attack&&old.secrets===state.secrets&&old.burning===state.burning)return entry.layer
    const layer=render(side,state)
    sides[side]={state,layer}
    return layer
  }
}
