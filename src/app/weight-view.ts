import { shift } from '../shared/calendar'
import type { Weight } from '../modules/weight'

export function kilograms(grams: number) {
  const digits = String(Math.abs(Math.round(grams))).padStart(4,'0')
  const fraction = digits.slice(-3).replace(/0+$/, '')
  return digits.slice(0,-3) + (fraction ? ',' + fraction : '')
}

export function deltaText(grams: number|null) {
  if (grams === null) return '—'
  return (grams > 0 ? '+' : grams < 0 ? '−' : '') + kilograms(grams) + ' кг'
}

export function demoWeights(today:string):Weight[] {
  const samples = [
    [0,74200],[2,74400],[4,74500],[6,74600],[12,74700],[18,74800],[24,74900],[29,75000],
    [36,74800],[43,75100],[50,75300],[57,74900],[64,75200],[71,75400],[90,75900],
    [150,75300],[300,75800],[480,74400],[740,75300],[1100,74700],[1461,75600],
  ] as const
  return samples.map(([days,grams])=>({id:crypto.randomUUID(),date:shift(today,-days),grams}))
}
