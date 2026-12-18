// A field can emit several input events during one edit. Keep a single undo point.
export function draftHistory<T>(initial:T){
  const values=[structuredClone(initial)]
  let cursor=0
  let group:object|undefined
  function step(delta:number){
    group=undefined
    if(cursor+delta<0||cursor+delta>=values.length)return
    cursor+=delta
    return structuredClone(values[cursor])
  }
  return {
    get canUndo(){return cursor>0},
    get canRedo(){return cursor<values.length-1},
    push(value:T,key?:object){
      if(JSON.stringify(values[cursor])===JSON.stringify(value))return
      if(!key||key!==group)cursor++
      values.splice(cursor,values.length-cursor,structuredClone(value))
      if(values.length>51){values.shift();cursor--}
      group=key
    },
    undo:()=>step(-1),redo:()=>step(1)
  }
}
