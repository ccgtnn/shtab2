import {expect,it} from 'vitest'
import {
  archiveMedicine, createMedicine, getCourses, getMedicineVersion, getIntakes, getIntakeHistory, getMedicineDays,
  getMedicineTotals, parseMedicineData, reviseMedicine, setIntake,
  type IntakeKey, type Medicine, type MedicineData, type MedicineVersion,
} from './index'

const id=(n:number)=>'aabbccdd-0000-4000-8000-'+String(n).padStart(12,'0')
const monday='2024-12-30', tuesday='2024-12-31', wednesday='2025-01-01', thursday='2025-01-02'
const version:MedicineVersion={
  effectiveFrom:monday,name:'Пример А',dosage:'Порция А',weekdays:null,
  slots:[{id:id(2),time:'18:00'},{id:id(3),time:'08:00'}],
}
const course:Medicine={id:id(1),startsOn:monday,endsOn:null,archivedOn:null,versions:[version]}
const other:Medicine={...course,id:id(4),endsOn:wednesday,versions:[{
  ...version,name:'Пример Б',weekdays:[1,3,5],slots:[{id:id(5),time:'08:00'}],
}]}
const empty:MedicineData={medicines:[],marks:[]}
const data=createMedicine(createMedicine(empty,course,monday),other,monday)
const key:IntakeKey={medicineId:course.id,date:monday,slotId:id(3)}
const changed:MedicineVersion={...version,effectiveFrom:wednesday,name:'Новое имя',
  dosage:'Порция Б',weekdays:[3,4],slots:[{id:id(3),time:'09:30'}]}

it('различает независимые приёмы, одинаковое время разных лекарств и повтор команды',()=>{
  const before=structuredClone(data)
  const once=setIntake(data,key,true,thursday)
  expect(setIntake(once,{...key,slotId:key.slotId.toUpperCase()},true,thursday)).toEqual(once)
  const second=setIntake(once,{...key,slotId:id(2)},true,thursday)
  expect(getIntakes(second,monday).map(r=>[r.time,r.taken])).toEqual([
    ['08:00',true],['08:00',false],['18:00',true],
  ])
  expect(getMedicineTotals(second,monday,monday,thursday)).toEqual({planned:3,taken:2})
  expect(getMedicineTotals(second,monday,monday,thursday,other.id)).toEqual({planned:1,taken:0})
  const undone=setIntake(second,key,false,thursday)
  expect(setIntake(undone,key,false,thursday)).toEqual(undone)
  expect(getIntakeHistory(undone,monday,thursday,thursday)).toMatchObject([{slotId:id(2)}])
  expect(data).toEqual(before)
  expect(once.marks).toEqual([key])
})

it('учитывает обе границы курса, дни недели, Новый год и обрезает статистику сегодняшним днём',()=>{
  expect(getIntakes(data,'2024-12-29')).toEqual([])
  expect(getIntakes(data,'2025-01-03',other.id)).toEqual([])
  expect(getMedicineVersion(data,other.id,tuesday)).toEqual(other.versions[0])
  expect(getMedicineVersion(data,other.id,thursday)).toBeNull()
  expect(getMedicineDays(data,monday,thursday,wednesday,other.id)).toEqual([
    {date:monday,planned:1,taken:0},{date:tuesday,planned:0,taken:0},{date:wednesday,planned:1,taken:0},
  ])
  expect(getMedicineTotals(data,monday,thursday,wednesday)).toEqual({planned:8,taken:0})
  expect(getMedicineDays(data,thursday,thursday,wednesday)).toEqual([])
  expect(getMedicineTotals(data,thursday,thursday,wednesday)).toEqual({planned:0,taken:0})
  expect(getIntakes(data,'9999-12-31')).toHaveLength(2)
  expect(getCourses(data,thursday).finished.map(m=>m.id)).toEqual([other.id])
  expect(getCourses(data,'2024-12-29').upcoming).toHaveLength(2)
})

it('фиксирует прошлые версии и запрещает менять отмеченный день',()=>{
  const marked=setIntake(data,{...key,date:tuesday},true,tuesday)
  const before=structuredClone(marked)
  expect(()=>reviseMedicine(marked,course.id,{...changed,effectiveFrom:tuesday},tuesday)).toThrow()
  expect(()=>reviseMedicine(marked,course.id,version,tuesday)).toThrow()
  const revised=reviseMedicine(marked,course.id,changed,tuesday)
  const backdated=setIntake(revised,key,true,thursday)
  expect(getIntakes(backdated,wednesday,course.id)).toMatchObject([
    {slotId:key.slotId,time:'09:30',name:changed.name,dosage:changed.dosage,taken:false},
  ])
  expect(getIntakeHistory(backdated,monday,thursday,thursday,course.id)).toMatchObject([
    {date:tuesday,name:version.name,dosage:version.dosage,time:'08:00'},
    {date:monday,name:version.name,dosage:version.dosage,time:'08:00'},
  ])
  expect(getMedicineTotals(backdated,monday,thursday,thursday,course.id)).toEqual({planned:6,taken:2})
  expect(()=>setIntake(backdated,{...key,date:wednesday,slotId:id(2)},true,thursday)).toThrow()
  expect(marked).toEqual(before)
  expect(parseMedicineData(JSON.parse(JSON.stringify(backdated)))).toEqual(backdated)
})

it('при правке без отметок заменяет версию с той же даты, сохраняя следующую',()=>{
  const later=reviseMedicine(data,course.id,changed,monday)
  const revised=reviseMedicine(later,course.id,{...version,effectiveFrom:tuesday,name:'Вторая'},tuesday)
  const next=reviseMedicine(revised,course.id,{...version,effectiveFrom:tuesday,name:'Третья'},tuesday)
  expect(next.medicines[0]!.versions).toHaveLength(3)
  expect(getIntakes(next,tuesday,course.id)[0]?.name).toBe('Третья')
  expect(getIntakes(next,wednesday,course.id)[0]?.name).toBe(changed.name)
})

it('архив завершает план после текущего дня, сохраняет факт и допускает исправление истории',()=>{
  const marked=setIntake(data,key,true,monday)
  const archived=archiveMedicine(marked,course.id,monday)
  expect(getCourses(archived,monday).active).toHaveLength(2)
  expect(getCourses(archived,tuesday).archived.map(m=>m.id)).toEqual([course.id])
  expect(getIntakes(archived,tuesday,course.id)).toEqual([])
  expect(getIntakes(archived,monday,course.id)[0]?.taken).toBe(true)
  expect(getMedicineTotals(archived,monday,thursday,thursday,course.id)).toEqual({planned:2,taken:1})
  expect(setIntake(archived,key,false,thursday).marks).toEqual([])
  expect(()=>setIntake(archived,{...key,date:tuesday},true,thursday)).toThrow()
  expect(()=>reviseMedicine(archived,course.id,changed,wednesday)).toThrow()
  expect(marked.medicines[0]!.archivedOn).toBeNull()
})

it('отклоняет будущие, чужие и несуществующие приёмы и неверные границы',()=>{
  for(const patch of [{date:'2025-02-29'},{medicineId:id(99)},{slotId:id(5)},
    {medicineId:other.id,slotId:id(5),date:tuesday},{date:'2024-12-29'}]){
    const invalid={...key,...patch}
    expect(()=>setIntake(data,invalid,true,wednesday)).toThrow()
    expect(()=>parseMedicineData({...data,marks:[invalid]})).toThrow()
  }
  expect(()=>getMedicineTotals(data,wednesday,monday,thursday)).toThrow()
  expect(()=>getIntakes(data,'2025-02-29')).toThrow()
  expect(()=>getMedicineDays(data,monday,tuesday,'bad')).toThrow()
})

it('проверяет уникальность UUID, приёмов, дат версий и связей во всём снимке',()=>{
  const slot=version.slots[0]!
  const malformed=[
    {...version,name:' '},{...version,dosage:' '},{...version,slots:[]},{...version,weekdays:[]},
    {...version,weekdays:[0]},{...version,weekdays:[1,1]},{...version,slots:[{...slot,time:'24:00'}]},
    {...version,slots:[slot,{...slot,id:id(9)}]}, {...version,slots:[slot,{...slot,time:'12:00'}]},
    {...version,slots:[{...slot,id:course.id}]},{...version,slots:[{...slot,id:id(5)}]},
  ]
  for(const v of malformed)
    expect(()=>parseMedicineData({medicines:[{...course,versions:[v]},other],marks:[]})).toThrow()
  for(const patch of [{id:'bad'},{endsOn:'2024-12-29'},{versions:[]},{versions:[changed]},
    {versions:[version,version]},{versions:[version,changed,{...version,effectiveFrom:tuesday}]},
    {endsOn:tuesday,versions:[version,changed]}])
    expect(()=>parseMedicineData({medicines:[{...course,...patch}],marks:[]})).toThrow()
  expect(()=>createMedicine(data,{...course,id:course.id.toUpperCase()},monday)).toThrow()
  expect(()=>parseMedicineData({...data,marks:[key,key]})).toThrow()
  expect(()=>parseMedicineData({...data,planned:4})).toThrow()
})

it('сверяет итоги полных и неполных недель с дневной динамикой до и после смены версии',()=>{
  const long=reviseMedicine(data,course.id,changed,monday)
  const marked=setIntake(long,{...key,date:'2025-01-30'},true,'2025-03-01')
  for(const start of [monday,tuesday,'2025-01-03','2025-01-26']){
    for(const end of ['2025-01-31','2025-02-01','2025-03-01']){
      const days=getMedicineDays(marked,start,end,'2025-03-01')
      expect(getMedicineTotals(marked,start,end,'2025-03-01')).toEqual({
        planned:days.reduce((n,d)=>n+d.planned,0),taken:days.reduce((n,d)=>n+d.taken,0),
      })
    }
  }
})

const dec9='2025-12-09', dec10='2025-12-10'
const laterKey={...key,date:dec10}
it('после перевода часов на 9 декабря факт за 10-е читается, но не входит в статистику',()=>{
  const saved=setIntake(data,laterKey,true,dec10)
  const loaded=parseMedicineData(JSON.parse(JSON.stringify(saved)))
  expect(loaded.marks).toEqual([laterKey])
  expect(getIntakeHistory(loaded,dec9,dec10,dec9)).toEqual([])
  expect(getMedicineDays(loaded,dec9,dec10,dec9)).toEqual([{date:dec9,planned:2,taken:0}])
  expect(getMedicineTotals(loaded,dec9,dec10,dec9)).toEqual({planned:2,taken:0})
  const updated=setIntake(loaded,{...key,date:dec9},true,dec9)
  expect(updated.marks).toContainEqual(laterKey)
  expect(getMedicineTotals(updated,dec9,dec10,dec10)).toEqual({planned:4,taken:2})
})

it('перевод часов не меняет дату архива и не блокирует отметку за 9 декабря',()=>{
  const saved=archiveMedicine(data,course.id,dec10)
  const loaded=parseMedicineData(JSON.parse(JSON.stringify(saved)))
  expect(getCourses(loaded,dec9).active[0]?.archivedOn).toBe(dec10)
  const updated=setIntake(loaded,{...key,date:dec9},true,dec9)
  expect(getCourses(updated,'2025-12-11').archived[0]?.archivedOn).toBe(dec10)
  expect(()=>createMedicine(empty,{...course,archivedOn:dec10},dec9)).toThrow()
})

it('9 декабря нельзя создать новую отметку за 10-е',()=>{
  expect(()=>setIntake(data,laterKey,true,dec9)).toThrow('будущую дату')
})

it('снимок с отметкой за 10 декабря отклоняется при чужом UUID или выходе за границы курса',()=>{
  expect(()=>parseMedicineData({...data,marks:[{...laterKey,slotId:id(5)}]})).toThrow()
  expect(()=>parseMedicineData({medicines:[{...course,endsOn:dec9}],marks:[laterKey]})).toThrow()
  expect(()=>parseMedicineData({medicines:[{...course,archivedOn:dec9}],marks:[laterKey]})).toThrow()
})
