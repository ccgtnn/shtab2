export const palettes={
  scarlet:{name:'Алый',core:0xfff8ef,inner:0xff482c,halo:0xff003c,thread:0xff8671,spark:0xffcb86,tip:0xff263e},
  blue:{name:'Насыщенный синий',core:0xf2f8ff,inner:0x3377ff,halo:0x183eff,thread:0x73baff,spark:0xb2eaff,tip:0x2662ff},
  ice:{name:'Ледяной голубой',core:0xf1ffff,inner:0x28dfff,halo:0x237aff,thread:0x83faff,spark:0xbcffff,tip:0x18bdff},
  pearl:{name:'Жемчужный белый',core:0xffffff,inner:0xe9eeff,halo:0x989dda,thread:0xfff5ed,spark:0xfff4da,tip:0xf7f5ff},
  gold:{name:'Золотой',core:0xffffee,inner:0xffc52d,halo:0xff780b,thread:0xffdf66,spark:0xfffbb2,tip:0xffaa18},
  violet:{name:'Фиолетовый',core:0xfff5ff,inner:0xc651ff,halo:0x812fff,thread:0xf995ff,spark:0xffceff,tip:0xb443ff},
  emerald:{name:'Изумрудный',core:0xeffff5,inner:0x20f6ab,halo:0x00ab77,thread:0x93ffce,spark:0xceffb5,tip:0x00df8e},
  pink:{name:'Розовый',core:0xfff4fb,inner:0xff72bd,halo:0xff218c,thread:0xffabd8,spark:0xffdfed,tip:0xff55a8},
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
