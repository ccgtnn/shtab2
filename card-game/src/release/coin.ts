import type {Card} from '../domain/cards.ts'
import {spell} from './recipes.ts'

// Generated after the opening deal, outside both deck and discovery pools.
export const coin:Card={
  cardId:'opening-coin',art:'opening-coin',token:true,faction:'neutral',
  kind:'spell',spell:'spark',name:'Монетка',cost:0,
  description:'Получите 1 ед. маны на этот ход.',
  recipe:spell({action:'mana',target:'free',mode:'temporary',amount:1})
}
