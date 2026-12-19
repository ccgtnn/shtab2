import type {Card,CardInstance} from '../domain/cards.ts'

// A deck may repeat a Card object. A canvas belongs to one hand entry only.
// Numeric IDs are local to each hand, including the two sides of a duel.
export function instanceSurfaces<T extends object>(create:(card:Card)=>T){
  const cache=new WeakMap<CardInstance,T>()
  return (item:CardInstance)=>{
    let surface=cache.get(item)
    if(!surface){
      surface=create(item.card)
      cache.set(item,surface)
    }
    return surface
  }
}
