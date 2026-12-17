// Damage.hp excludes armor and protection. Poison executes separately.
export function stolenHealth(targetHP:number,hpDamage:number){
  return Math.max(0,Math.min(targetHP,hpDamage))
}
