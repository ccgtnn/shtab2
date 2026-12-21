import type {Archive,Selection} from './archive.ts'

export function champion(state:Archive,path:string){
  const id=state.champions?.[path]
  return state.models.find(e=>e.id===id&&e.model.path===path)
}

export function recordSelection(state:Archive,result:Selection){
  const {path,candidate,incumbent,promoted}=result
  if(champion(state,path)?.id!==incumbent||
    !state.models.some(e=>e.id===candidate&&e.model.path===path))throw Error('Состав отбора изменился')
  ;(state.selections??=[]).push(result)
  if(promoted)(state.champions??={})[path]=candidate
}
