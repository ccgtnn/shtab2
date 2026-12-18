// A small, closed vocabulary. Extend only with a tested consumer.
export type Amount=number|{count:'enemyUnits',factor:number,cap:number}
export type DrawStep={action:'draw',target:'deck'|'spellDeck'|'expensiveDeck',amount:number}
export type Step=
  | DrawStep
  | {action:'heal',target:'chosenCharacter'|'ownHero',amount:Amount}
  | {action:'damage',target:'randomEnemy'|'randomEnemyUnit'|'enemyUnits'|'allOthers'|'chosenUnit'|'chosenCharacter',amount:number}
  | {action:'freeze',target:'chosenUnit'}
  | {action:'armor',target:'ownHero',amount:number}
  | {if:'chosenFrozen',then:Step[],else:Step[]}
export type Trigger='enter'|'death'|'play'|'selfDamaged'
export type Recipe={
  version:2
  keywords:'taunt'[]
  effects:{when:Trigger,steps:Step[]}[]
}
