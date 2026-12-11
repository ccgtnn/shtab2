import { expect, it } from 'vitest'
import { disciplineDay } from './index'

const day = {previous:80,planned:5,done:0,harmful:0,closed:true}
it.each([[5,0,82],[4,0,80],[3,0,78],[0,0,72],[5,1,79],[0,2,70]] as const)(
  'отметок %i, вредных %i, итог %i', (done,harmful,total) => {
    expect(disciplineDay({...day,done,harmful})).toBe(total)
  })
it('отличает активный день и выходной от пропуска', () => {
  expect(disciplineDay({...day,closed:false})).toBe(80)
  expect(disciplineDay({...day,planned:0})).toBe(80)
  expect(disciplineDay({...day,planned:0,harmful:1})).toBe(77)
})
it('отклоняет неверный ввод', () => {
  for (const done of [-1,6,NaN,0.5]) expect(()=>disciplineDay({...day,done})).toThrow()
})
it('повторяет расчёт от исправленной даты', () => {
  const next = (done:number) => disciplineDay({...day,done:5,previous:disciplineDay({...day,done})})
  expect(next(3)).toBeCloseTo(80.2)
  expect(next(4)).toBe(82)
})
