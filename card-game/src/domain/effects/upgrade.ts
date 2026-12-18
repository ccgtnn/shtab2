import {aura} from '../abilityBuilder.ts'
import type {Recipe,CreatureRecipe} from './model.ts'

// Upgrade the working copy only. Cancelling must preserve the original JSON.
export function creatureDraft(source:Recipe):CreatureRecipe{
  if(source.version===3)return source
  const {aura:kind,auraTarget,auraValue,auraHealth,...properties}=source.passive??{}
  const effect=aura({aura:kind,auraTarget,auraValue,auraHealth})
  const draft:CreatureRecipe={version:3,effects:source.effects,keywords:source.keywords,auras:effect?[effect]:[]}
  if(Object.keys(properties).length)draft.passive=properties
  return draft
}
