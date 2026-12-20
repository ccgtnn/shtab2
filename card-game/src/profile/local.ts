import {initialProfile,parseProfile,type Profiles} from './model.ts'

const key='voidbreakers.profile.v1'
type Disk=Pick<Storage,'getItem'|'setItem'>
export function localProfiles(open:()=>Disk):Profiles{
  function read(){
    const raw=open().getItem(key)
    if(raw===null)return {revision:0,data:initialProfile()}
    const {revision,data}=JSON.parse(raw)
    if(!Number.isSafeInteger(revision)||revision<1)throw Error('Повреждён профиль')
    return {revision,data:parseProfile(JSON.stringify(data))}
  }
  function write({data,revision}:ReturnType<typeof read>){
    const next={revision:revision+1,data:parseProfile(JSON.stringify(data))}
    open().setItem(key,JSON.stringify(next))
    return next
  }
  async function locked<T>(run:()=>T){
    return typeof window!=='undefined'&&navigator.locks?navigator.locks.request(key,run):run()
  }
  return {
    async read(){return read()},
    save(data,revision){
      return locked(()=>{
        if(read().revision!==revision)throw Error('Профиль изменился. Откройте его заново.')
        return write({data,revision})
      })
    },
    seen(id){
      return locked(()=>{
        const current=read()
        if(!current.data.unseen.includes(id))return current
        current.data.unseen=current.data.unseen.filter(key=>key!==id)
        return write(current)
      })
    },
    async record(result){
      await locked(()=>{
        const current=read()
        current.data.stats[result]++
        write(current)
      })
    }
  }
}
