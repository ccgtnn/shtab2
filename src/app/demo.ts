import { defaultTarget, type Night } from '../modules/sleep'
import { shift } from '../shared/calendar'

import type { emptyLegacyDay } from './history-data'

type Day = ReturnType<typeof emptyLegacyDay>
const samples: Day['values'][] = [
  [null,1,null,null,1,null,8],[null,1,null,null,null,1,5],[null,null,null,null,1,null,7],
  [null,1,null,null,1,1,null],[null,null,null,null,null,null,8],[null,1,null,null,1,null,6],
  [null,1,null,null,null,null,null]
]
export function demoDays(today: string): Record<string, Day> {
  return Object.fromEntries(samples.map((values, i) => [shift(today, i - 6), {
    sleep:0,
    values: [...values],
    tasks:i===6?['Разобрать план на неделю','Заняться TypeScript','Ответить на письмо'].map((name,j)=>({name,done:j===2,main:j===0})):[],
    expenses:i===6?[{title:'Продукты',amount:86000}]:[]
  } satisfies Day]))
}

export function demoNights(today: string) {
  const rows: Night[] = []
  for (let i = 0; i < 60; i++) {
    if (i % 13 === 8 || i === 17) continue
    const date = shift(today, -i)
    const midnight = Date.parse(date + 'T00:00Z')
    const start = midnight + [-20, -60, 30, 35, -15, 70, -55, -45, 0, 65, 120, 95, 10][i % 13]! * 60000
    const end = midnight + [440, 425, 510, 480, 495, 570, 460, 530, 500, 600, 620][i % 11]! * 60000
    rows.push({
      kind: 'interval',
      id: crypto.randomUUID(),
      date,
      zone: 'UTC',
      start,
      end,
      target: defaultTarget,
    })
  }
  return rows
}
