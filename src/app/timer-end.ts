// Represent wall-clock fields on a UTC scale, without the device's DST normalization.
export function endOptions(value:string, zone:string) {
  const wall = Date.parse(value+'Z')
  if (!Number.isFinite(wall)) return []
  const format = new Intl.DateTimeFormat('en-GB',{
    timeZone:zone, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit',
  })
  function offsetAt(stamp:number) {
    const parts = Object.fromEntries(format.formatToParts(stamp).map(p=>[p.type,p.value]))
    const local = Date.parse(parts.year!.padStart(4,'0')+'-'+parts.month+'-'+parts.day+'T'+
      parts.hour+':'+parts.minute+':'+parts.second+'Z')
    return local - Math.floor(stamp/1000)*1000
  }

  // Probe both sides of a transition, then round-trip each candidate in the same zone.
  const offsets = new Set([-1,0,1].map(d=>offsetAt(wall+d*86400000)))
  return [...offsets].filter(delta=>offsetAt(wall-delta)===delta)
    .sort((a,b)=>b-a)
    .map(delta=>({
      stamp:wall-delta,
      offset:'UTC'+(delta<0?'-':'+')+new Date(Math.abs(delta)).toISOString().slice(11,16),
    }))
}
