export const palettes={
  scarlet:{name:'Алый',core:0xfff8ef,inner:0xff482c,halo:0xff003c,thread:0xff8671,spark:0xffcb86,tip:0xff263e},
  ice:{name:'Ледяной голубой',core:0xf1ffff,inner:0x28dfff,halo:0x237aff,thread:0x83faff,spark:0xbcffff,tip:0x18bdff},
  violet:{name:'Фиолетовый',core:0xfff5ff,inner:0xc651ff,halo:0x812fff,thread:0xf995ff,spark:0xffceff,tip:0xb443ff},
  gold:{name:'Золотой',core:0xffffee,inner:0xffc52d,halo:0xff780b,thread:0xffdf66,spark:0xfffbb2,tip:0xffaa18},
} as const
export type Palette=keyof typeof palettes

// One cycle per passing crest. Positions are fractions of the measured shaft.
export const crests=3
export const sparkLimit=12
export const cycle=(phase:number)=>phase*1.5
export const crestAt=(beat:number,index:number)=>((beat+index)%crests)/crests

// Each spark peels away as a crest passes its fixed emission point.
// No random state or particle lifetime survives a cancelled gesture.
export function sparkAt(beat:number,index:number){
  const origin=.06+.66*((index*7)%sparkLimit)/sparkLimit
  const elapsed=beat-origin*crests
  const age=elapsed-Math.floor(elapsed)
  return {
    t:origin+.26*age,
    drift:(index%2?1:-1)*(.22+age*(1.45+index%3*.45)),
    alpha:Math.sin(Math.PI*age)**2,
  }
}
