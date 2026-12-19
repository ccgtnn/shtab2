import type {Match} from '../arena/match.ts'

// Count only effects that still rely on this unit staying on the board.
// Battlecries, death triggers and permanent player effects have a different lifetime.
export function unitValue(g:Match,id:number){
  const a=g.arena,s=a.effective(id)
  const power=a.power(id)*(s.windfury?1.7:1)
  const support=!s.silenced&&(s.aura||s.auras?.length||s.spellPower||
    a.card(id)?.recipe?.effects.some(e=>!e.duration&&e.when!=='enter'&&e.when!=='death'&&e.when!=='play'))
  return power*(s.freeze ? .65 : 1.45)+a.shown[id]*.92+(s.armor??0)*.7+
    (s.divine?2:0)+(s.taunt?1:0)+(s.poison?2:0)+(s.rebirth?2:0)+(s.lifesteal?1:0)+(support?1.5:0)
}
