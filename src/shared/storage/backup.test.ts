import {expect,it} from 'vitest'
import {pack,unpack} from './backup'
it('читает открытую копию',async()=>{
  expect(await unpack(await pack({days:{}},''),'')).toEqual({days:{}})
})
it('защищает файл и отклоняет другой пароль',async()=>{
  const file=await pack({value:'Задача'},'example')
  expect(file).not.toContain('Задача')
  expect(await unpack(file,'example')).toEqual({value:'Задача'})
  await expect(unpack(file,'other')).rejects.toThrow()
})
