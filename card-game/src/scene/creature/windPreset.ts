// Approved workshop appearance. No preview counters or active abilities.
const common={
  windStyle:'C',windDirection:'cw',windPower:95,windGlow:70,windBurst:150
} as const
const normal={...common,windColor:'white',windSpeed:100,windRadius:108,
  windLength:100,windWidth:69,windWave:89,windTempo:86} as const
const gold={...common,windColor:'gold',windSpeed:99,windRadius:109,
  windLength:102,windWidth:64,windWave:86,windTempo:83} as const
export const windPreset=(legend:boolean)=>legend?gold:normal
