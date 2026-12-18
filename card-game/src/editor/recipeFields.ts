import {priceFields} from './priceFields.ts'
import {creatureDraft} from '../domain/effects/upgrade.ts'
import {spell} from './spellFields.ts'
import {creature} from './creatureFields.ts'
import type {Recipe} from '../domain/effects/model.ts'
import {controls} from './recipeControls.ts'

export function recipeFields(panel:HTMLElement,initial:Recipe,commit:(r:Recipe)=>void){
  const draft=structuredClone(initial.effects[0]?.when==='play'?initial:creatureDraft(initial))
  const save=()=>commit(structuredClone(draft))
  const ui=controls(panel,()=>{draw();save()},save)
  function draw(){
    const previous=panel.querySelector<HTMLElement>('article:not([hidden])')
    const top=previous?.scrollTop??0
    ui.remember()
    panel.replaceChildren()
    const first=draft.effects[0]
    if(draft.version===2){spell(ui,first.steps);priceFields(ui,first)}
    else creature(ui,draft)
    const page=panel.querySelector<HTMLElement>('article:not([hidden])')
    if(page&&page.dataset.page===previous?.dataset.page)page.scrollTop=top
    const tab=panel.querySelector<HTMLElement>('nav [aria-pressed=true]')
    if(tab&&tab.parentElement){
      const nav=tab.parentElement
      nav.scrollTop=Math.max(0,tab.getBoundingClientRect().top-nav.getBoundingClientRect().top-nav.clientHeight/2)
    }
  }
  draw()
}
