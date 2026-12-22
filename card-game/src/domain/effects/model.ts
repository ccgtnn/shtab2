export type Filter={
  side:'either'|'enemy'|'ally'
  health:'any'|'full'|'wounded'
  frozen?:boolean
  burning?:boolean
  tribe?:import('../cards.ts').Tribe
  limit?:{stat:'attack'|'health',op:'min'|'max',value:number}
}
// A small, closed vocabulary. Extend only with a tested consumer.
export type Amount=number|{count:'enemyUnits',factor:number,cap:number}
export type DrawStep=
  | import('./drawSearch.ts').SearchDraw
  | {action:'draw',target:'deck',amount:number,frozenBonus?:keyof typeof import('./drawText.ts').bonusSpells}
  | {action:'draw',target:'spellDeck'|'expensiveDeck',amount:number}
export type Step=
  | import('./reinforcement.ts').Special
  | {action:'chargeWith',target:'self',tribe:import('../cards.ts').Tribe,amount?:never}
  | {action:'recruit',target:'free',tribe:import('../cards.ts').Tribe,amount:number,maxCost:number}
  | {action:'hunt',target:'chosenUnit',mode:'mark',amount?:never}
  | {action:'hunt',target:'chosenUnit',mode:'hit'|'execute',amount:number}
  | {action:'selfHit',target:'ownHero',amount:number}
  | {action:'reflect',target:'enemyHero',amount?:never}
  | {action:'enemyWave',target:'allEnemies',amount:number}
  | import('./secrets.ts').Trap
  | {action:'combo',target:'self',mode:'buff'|'perCard'|'draw',amount:number}
  | {action:'playSecret',target:'free',amount?:never}
  | {action:'rearm',target:'free',amount?:never}
  | {action:'retaliate',target:'randomEnemy',amount:number}
  | import('./combined.ts').Combined
  | {action:'buffUnit',target:'chosenUnit',amount:number,filter?:Filter}
  | import('./mana.ts').Mana
  | {action:'healSelf',target:'self',amount:number}
  | {action:'secret',target:'free',threshold:number,amount?:never}
  | {action:'restoreShield',target:'shieldedUnit',amount?:never}
  | {action:'healGrowth',target:'healedUnit',amount:number}
  | {action:'splash',target:'chosenCharacter',amount:number,adjacent:number}
  | {action:'armorVolley',target:'allOthers',amount:number,armor:number,extra:number}
  | {action:'markDraw',target:'chosenUnit',amount:number}
  | import('./control.ts').Control
  | import('./frostGroup.ts').FrostGroup
  | import('./schoolPrice.ts').SchoolPrice
  | import('./cardChoice.ts').CardChoice
  | import('./cardCopy.ts').CopyCards
  | import('./groupStats.ts').GroupStats
  | import('./destroy.ts').Destroy
  | import('./sequence.ts').Sequence
  | DrawStep
  | import('./creation.ts').Creation
  | import('./unitChanges.ts').UnitChange
  | {action:'grantShield',target:'randomAllyUnit',amount?:never}
  | {action:'returnSelf',target:'self',amount?:never}
  | {action:'burn',target:'enemies'|'enemyUnits'|'allies'|'everyone',amount:number}
  | {action:'attack',target:'self',amount:number,duration:'turn'|'board'}
  | {action:'growth',target:'self',amount:number}
  | {action:'mend',target:'mostWounded',amount:number}
  | {action:'setAttack',target:'chosenUnit',from:'hp'|'maxHP',duration:'turn',amount?:never,filter?:Filter}
  | {action:'health',target:'chosenUnit',amount:number,enemyWard?:'nextStart',filter?:Filter}
  | {action:'heal',target:'chosenCharacter'|'ownHero',amount:Amount,filter?:Filter}
  | {action:'damage',previous?:import('./playHistory.ts').Previous,target:'allEnemies'|'randomEnemy'|'randomEnemyUnit'|'enemyUnits'|'allOthers'|'chosenUnit'|'chosenCharacter',amount:number,filter?:Filter}
  | {action:'freeze',target:'chosenUnit',filter?:Filter}
  | {action:'armor',target:'ownHero',amount:number}
  | {if:'matches',target:'chosenCharacter'|'chosenUnit',test:Filter,filter?:Filter,then:Step[],else:Step[]}
  | {if:'chosenFrozen',then:Step[],else:Step[]}
export type Trigger='enter'|'death'|'play'|'selfDamaged'|import('./events.ts').EventName
export type Effect={fallen?:import('../cards.ts').Tribe,summoned?:import('../cards.ts').Tribe,played?:import('./playHistory.ts').PlayFilter,price?:import('./price.ts').PriceRule,when:Trigger,steps:Step[],requires?:Filter,duration?:'match',school?:import('../factions.ts').School,
  shieldOwner?:'self'|'other',first?:true,limit?:number,perTurn?:number}
type Properties=Pick<import('../abilityBuilder.ts').Rules,'tribe'|'armor'|'spellPower'>
type LegacyAura=Pick<import('../abilityBuilder.ts').Rules,'aura'|'auraTarget'|'auraValue'|'auraHealth'>
type Blocks={
  keywords:(keyof typeof import('../abilityBuilder.ts').keywords)[]
  effects:Effect[]
}
export type CreatureRecipe=Blocks & {version:3,trait?:keyof typeof import('./reinforcement.ts').traits,firstPrice?:import('./playHistory.ts').FirstPrice,equipment?:import('./equipment.ts').GearRule[],auras:import('../cards.ts').Aura[],passive?:Properties}
export type Recipe=CreatureRecipe | (Blocks & {version:2,auras?:never,passive?:Properties & LegacyAura})
