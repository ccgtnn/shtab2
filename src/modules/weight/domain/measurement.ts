import { localDate } from '../../../shared/daily'
import { weight, type Weight } from './weight'

export function parseKilograms(input: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,3}))?$/.exec(input.trim())
  if (!match) return null
  const grams = Number(match[1] + (match[2] ?? '').padEnd(3, '0'))
  return Number.isSafeInteger(grams) && grams > 0 ? grams : null
}

export type WeightAction =
  | { kind: 'create' | 'restore'; row: Weight }
  | { kind: 'edit'; id: string; row: Weight }
  | { kind: 'remove'; id: string }

export function applyWeight(rows: readonly Weight[], action: WeightAction, today: string) {
  localDate.parse(today)
  if (action.kind === 'remove') return weight.remove(rows, action.id)
  if (action.row.date > today) throw new RangeError('Нельзя записать вес за будущую дату.')
  if (action.kind === 'edit') return weight.edit(rows, action.id, action.row)
  return weight[action.kind](rows, action.row)
}
