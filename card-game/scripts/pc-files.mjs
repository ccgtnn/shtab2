import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
export function save(dir,name,data){
  mkdirSync(dir,{recursive:true})
  const file=join(dir,name+'.json')
  writeFileSync(file+'.tmp',JSON.stringify(data),{flush:true})
  renameSync(file+'.tmp',file)
}

export function checkpoint(dir,name){
  const file=join(dir,name+'.json')
  return {
    read(){
      if(!existsSync(file))return null
      const {data,hash}=JSON.parse(readFileSync(file,'utf8'))
      if(digest(data)!==hash)throw Error('Повреждён файл '+file)
      return data
    },
    write(data){save(dir,name,{data,hash:digest(data)})}
  }
}
