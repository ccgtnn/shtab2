import {it, expect} from 'vitest'
import {edge,affected} from './graph.mjs'
it('блокирует обход публичного API и обратную зависимость shared',()=>{
  expect(()=>edge('src/modules/a/a.ts','src/modules/b/domain/x.ts')).toThrow()
  expect(()=>edge('src/shared/a.ts','src/modules/b/index.ts')).toThrow()
  expect(()=>edge('src/modules/a/a.ts','src/modules/b/index.ts')).not.toThrow()
})
it('вычисляет косвенных потребителей',()=>{
  const g=new Map([['today',{deps:new Set(['habits'])}],['habits',{deps:new Set(['discipline'])}]])
  expect(affected(g,['discipline'])).toEqual(['discipline','habits','today'])
})
