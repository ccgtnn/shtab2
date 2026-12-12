import {expect,it} from 'vitest'
import {applyMeditation,parseMeditation,sessionsOn,summary,dailyMinutes} from './index'

const date='2026-12-31',today='2027-01-01'
const one={date,id:crypto.randomUUID(),minutes:5,note:'Вечер'}
const two={date,id:crypto.randomUUID(),minutes:10}
const rows=parseMeditation([one,two,{...two,date:today,id:crypto.randomUUID()}])
it('суммирует отдельные записи, ограничивает период и не подменяет пропуски нулём',()=>{
  expect(summary(rows,date,today,today)).toEqual({minutes:25,sessions:3,days:2})
  expect(summary(rows,date,today,date)).toEqual({minutes:15,sessions:2,days:1})
  expect(summary(rows,today,today,today).minutes).toBe(10)
  expect(dailyMinutes(rows).get('2026-12-30')).toBeUndefined()
  expect(sessionsOn(rows,date)).toEqual([one,two])
  expect(()=>summary(rows,today,date,today)).toThrow()
})
it('пересчитывает после изменения, удаления и восстановления, сохраняя UUID и оригинал',()=>{
  const edited=applyMeditation(rows,{kind:'edit',row:{...one,minutes:9}},today)
  expect(dailyMinutes(edited).get(date)).toBe(19)
  const removed=applyMeditation(edited,{kind:'remove',id:one.id},today)
  expect(dailyMinutes(removed).get(date)).toBe(10)
  const restored=applyMeditation(removed,{kind:'restore',row:one},today)
  expect(restored).toContainEqual(one)
  expect(rows[0]).toEqual(one)
  expect(dailyMinutes(restored).get(date)).toBe(15)
})
it('валидирует снимок независимо от часов и запрещает будущие команды и дубликаты',()=>{
  expect(()=>parseMeditation([one,one])).toThrow()
  for(const minutes of [0,-5,1.2,1441])expect(()=>parseMeditation([{...one,minutes}])).toThrow()
  for(const row of [{...one,id:'x'},{...one,date:'2026-02-29'}])expect(()=>parseMeditation([row])).toThrow()
  expect(()=>applyMeditation(rows,{kind:'restore',row:one},today)).toThrow()
  expect(()=>applyMeditation([],{kind:'create',row:one},'2026-12-30')).toThrow()
  expect(()=>applyMeditation(rows,{kind:'edit',row:{...one,date:today}},date)).toThrow()
})

it('не увеличивает дневной итог сверх 1440, старое превышение можно уменьшать поэтапно',()=>{
  const full=parseMeditation([{...one,minutes:1440}])
  expect(()=>applyMeditation(full,{kind:'create',row:two},today)).toThrow(/1440/)
  expect(()=>applyMeditation(full,{kind:'restore',row:two},today)).toThrow(/1440/)
  const other={...two,date:today}
  expect(()=>applyMeditation([...full,other],{kind:'edit',row:two},today)).toThrow(/1440/)
  const excess=parseMeditation([...full,two])
  expect(()=>applyMeditation(excess,{kind:'edit',row:{...two,minutes:11}},today)).toThrow(/1440/)
  const partial=applyMeditation(excess,{kind:'edit',row:{...two,minutes:5}},today)
  expect(dailyMinutes(partial).get(date)).toBe(1445)
  const corrected=applyMeditation(partial,{kind:'edit',row:{...one,minutes:1435}},today)
  expect(dailyMinutes(corrected).get(date)).toBe(1440)
  expect(applyMeditation(excess,{kind:'remove',id:two.id},today)).toEqual(full)
})
