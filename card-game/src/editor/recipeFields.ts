import {equipmentFields} from './equipmentFields.ts'
import {draftHistory} from './draftHistory.ts'
import {pagePicker,stepNavigation} from './recipeNavigation.ts'
import './recipeNavigation.css'
import {priceFields} from './priceFields.ts'
import {creatureDraft} from '../domain/effects/upgrade.ts'
import {spell} from './spellFields.ts'
import {creature} from './creatureFields.ts'
import type {Recipe} from '../domain/effects/model.ts'
import {controls} from './recipeControls.ts'

export function recipeFields(panel:HTMLElement,initial:Recipe,commit:(r:Recipe,unchanged:boolean)=>void,weapon=false){
  let draft=structuredClone(initial.effects[0]?.when==='play'?initial:creatureDraft(initial))
  const dialog=panel.closest('dialog')!
  panel.tabIndex=-1
  function keepFocus(){
    if(dialog.open&&!dialog.contains(document.activeElement))panel.focus({preventScroll:true})
  }
  const undo=dialog.querySelector<HTMLButtonElement>('#undoEdit')!
  const redo=dialog.querySelector<HTMLButtonElement>('#redoEdit')!
  const history=draftHistory(draft)
  const baseline=JSON.stringify(draft)
  function publishDraft(){
    commit(structuredClone(draft),JSON.stringify(draft)===baseline)
  }
  function sync(){
    undo.disabled=!history.canUndo
    redo.disabled=!history.canRedo
    keepFocus()
  }
  function save(key?:object){
    history.push(draft,key)
    sync()
    publishDraft()
  }
  function restore(value?:Recipe){
    if(!value)return
    draft=value
    draw(true)
    sync()
    publishDraft()
  }
  sync()
  undo.onclick=()=>restore(history.undo())
  redo.onclick=()=>restore(history.redo())
  dialog.onkeydown=e=>{
    if(panel.hidden||!(e.ctrlKey||e.metaKey)||e.altKey||e.target instanceof HTMLInputElement&&['number','text'].includes(e.target.type))return
    const key=e.key.toLowerCase()
    if(key!=='z'&&key!=='y')return
    e.preventDefault()
    if(key==='y'||e.shiftKey)redo.click()
    else undo.click()
  }
  const ui=controls(panel,()=>{draw();save()},save)
  if(weapon||draft.version===3&&draft.equipment?.length)ui.select('equipment')
  else if(draft.version===3&&draft.firstPrice)ui.select('firstPrice')
  else if(draft.effects.some(e=>e.when==='death'&&e.steps.some(s=>'action' in s&&s.action==='control')))ui.select('death0')
  else if(draft.effects.some(e=>e.when==='allyHealed'))ui.select('allyHealed0')
  else if(draft.effects.some(e=>e.when==='cardPlayed'))ui.select('cardPlayed0')
  else if(draft.effects.some(e=>e.when==='enter'&&e.steps.some(s=>'action' in s&&(s.action==='freezeGroup'||s.action==='schoolPrice'))))ui.select('enter0')
  function draw(restore=false){
    const previous=panel.querySelector<HTMLElement>('article:not([hidden])')
    const top=previous?.scrollTop??0
    ui.remember(restore)
    panel.replaceChildren()
    const first=draft.effects[0]
    if(draft.version===2){spell(ui,first.steps);priceFields(ui,first)}
    else{
      if(!weapon)creature(ui,draft)
      equipmentFields(ui,draft,weapon)
    }
    pagePicker(panel)
    stepNavigation(panel)
    const page=panel.querySelector<HTMLElement>('article:not([hidden])')
    if(page&&page.dataset.page===previous?.dataset.page)page.scrollTop=top
    const tab=panel.querySelector<HTMLElement>('nav [aria-pressed=true]')
    ui.finish()
    if(tab&&tab.parentElement){
      const nav=tab.parentElement
      nav.scrollTop=Math.max(0,tab.getBoundingClientRect().top-nav.getBoundingClientRect().top-nav.clientHeight/2)
    }
  }
  draw()
}
