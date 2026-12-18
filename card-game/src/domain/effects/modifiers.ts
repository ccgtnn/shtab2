import type {Filter} from './model.ts'

export const burnGroups={enemies:'всех противников',enemyUnits:'всех вражеских существ',allies:'всех союзников',everyone:'всех персонажей'}
export const multiplied={burnDamage:'урон от горения',burn:'число накладываемых уровней горения'}
export const sides={either:'все персонажи',enemy:'противники',ally:'союзники'}
export type Multiplier={kind:'multiply',effect:keyof typeof multiplied,side:Filter['side'],factor:number}
