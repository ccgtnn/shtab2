import { expect, it } from 'vitest'
import { endOptions } from './timer-end'

const zone = 'Europe/Berlin'

it('однозначное время сохраняет секунды и дробное смещение зоны',()=>{
  expect(endOptions('2026-02-01T12:13:14','Asia/Kathmandu')).toEqual([
    {stamp:Date.parse('2026-02-01T06:28:14Z'),offset:'UTC+05:45'},
  ])
})

it('весной не подменяет отсутствующее время следующим часом',()=>{
  expect(endOptions('2026-03-29T02:30',zone)).toEqual([])
})

it('осенью возвращает оба момента в хронологическом порядке',()=>{
  expect(endOptions('2026-10-25T02:30',zone)).toEqual([
    {stamp:Date.parse('2026-10-25T00:30Z'),offset:'UTC+02:00'},
    {stamp:Date.parse('2026-10-25T01:30Z'),offset:'UTC+01:00'},
  ])
})
