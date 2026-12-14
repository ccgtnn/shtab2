// Times in ms, recoil and pullback in radii, shake in CSS pixels.
export const presets = {
  light: {windup:65, dash:95, stop:25, recovery:170, pull:.19, lift:.06,
    tilt:.085, recoil:.21, shake:1.6, sparks:9, pitch:185, decay:.10},
  medium: {windup:100, dash:130, stop:45, recovery:230, pull:.29, lift:.10,
    tilt:.12, recoil:.34, shake:3, sparks:15, pitch:135, decay:.16},
  heavy: {windup:145, dash:155, stop:65, recovery:300, pull:.42, lift:.14,
    tilt:.16, recoil:.48, shake:4.6, sparks:22, pitch:96, decay:.23},
}
export type Impact = Readonly<typeof presets.medium>

export function timing(p:Impact) {
  const contact=p.windup+p.dash
  const bounce=contact+p.stop
  const release=bounce+p.recovery
  return {contact,bounce,release,end:Math.max(release,contact+510)}
}

export const maxParticles=64
export function particleCount(value:number){
  return Math.max(0,Math.min(maxParticles,Math.floor(value)))
}
