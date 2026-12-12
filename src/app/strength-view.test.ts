import {expect,it} from 'vitest'
import {progress,sessionVolume,strength,summary,type Session} from '../modules/workouts'
import {catalog,previousResults,draft,finish,grams,kg,exampleSessions} from './strength-view'

const end='2026-12-10'
const data={home:[],sessions:exampleSessions(end)}
const latest=data.sessions[0]!
const first=latest.exercises[0]!
it('preserves order, identities and decimal kilograms',()=>{
  expect(grams('12,34')).toBe(12340)
  expect(grams('0.01')).toBe(10)
  expect(kg(12340)).toBe('12,34')
  for(const text of ['', '0','1.001','1000.01','-1','1e2'])expect(()=>grams(text)).toThrow()
  expect(finish(draft(latest))).toEqual(latest)
  const edit=draft(latest)
  edit.exercises.reverse()
  edit.exercises[0]!.sets.reverse()
  expect(finish(edit).exercises[0]!.sets[0]!.id).toBe(latest.exercises.at(-1)!.sets.at(-1)!.id)
  expect(finish(draft(latest))).toEqual(latest)
})
it('limits previous results by date and counts only weighted volume',()=>{
  expect(catalog(data).get(first.exerciseId)).toEqual({exerciseId:first.exerciseId,name:first.name,weighted:true})
  const rows=previousResults(data,latest.date)
  expect(rows.get(first.exerciseId)?.date).toBe(data.sessions[1]!.date)
  expect(previousResults(data,'2000-01-01').size).toBe(0)
  const only:Session={...latest,exercises:[first,{...latest.exercises[1]!,grams:null}]}
  expect(sessionVolume(only)).toBe(first.grams!*first.sets.reduce((n,s)=>n+s.reps,0))
  expect(sessionVolume({...only,exercises:only.exercises.slice(1)})).toBeNull()
})
it('recalculates records for edits, deletion and undo, excluding the future',()=>{
  const before=data.sessions[1]!
  const changed={...before,exercises:before.exercises.map(e=>e.exerciseId===first.exerciseId?{...e,grams:first.grams}:e)}
  const record=(log:typeof data|ReturnType<typeof strength.edit>)=>progress(log,first.exerciseId,latest.date,end).points[0]!.isRecord
  expect(record(data)).toBe(true)
  const edited=strength.edit(data,before.id,changed)
  expect(record(edited)).toBe(false)
  const removed=strength.remove(edited,before.id)
  expect(record(removed)).toBe(true)
  expect(record(strength.restore(removed,changed))).toBe(false)
  expect(summary(data,'0001-01-01',before.date).workouts).toBe(data.sessions.length-1)
})
