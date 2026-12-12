import {home, strength, parseWorkouts, type Workouts, type HomeSet, type Session} from '../modules/workouts'

export const emptyWorkouts = ():Workouts => ({home:[],sessions:[]})

// Only immutable results of the domain parser can be reused. IndexedDB and
// JSON copies always have new identities and must pass full validation.
const verified = new WeakSet<Workouts>()
function remember(data:Workouts) {
  verified.add(data)
  return data
}
export function validateWorkouts(input:unknown) {
  if (verified.has(input as Workouts)) return input as Workouts
  return remember(parseWorkouts(input))
}

type Write = {version:number,mutation:string}
interface Store<S> {
  read(): Promise<{version:number,data:S}|undefined>
  update(transform:(raw:S|undefined)=>S,version:number,mutation:string):Promise<number>
}
interface Operations<T> {
  create(data:Workouts,row:T):Workouts
  edit(data:Workouts,id:string,row:T):Workouts
  remove(data:Workouts,id:string):Workouts
  restore(data:Workouts,row:T):Workouts
}

export function workoutRepository<S extends {workouts:Workouts}>(store:Store<S>, empty:()=>S) {
  function update(change:(data:Workouts)=>Workouts, write:Write) {
    return store.update(raw=>{
      const data=raw ?? empty()
      return {...data,workouts:remember(change(data.workouts))}
    },write.version,write.mutation)
  }
  function repository<T>(api:Operations<T>) {
    return {
      create:(row:T,w:Write)=>update(data=>api.create(data,row),w),
      edit:(id:string,row:T,w:Write)=>update(data=>api.edit(data,id,row),w),
      remove:(id:string,w:Write)=>update(data=>api.remove(data,id),w),
      restore:(row:T,w:Write)=>update(data=>api.restore(data,row),w),
    }
  }
  return {
    async read(){
      const record=await store.read()
      return {version:record?.version ?? 0,...validateWorkouts(record ? record.data.workouts : emptyWorkouts())}
    },
    home:repository<HomeSet>(home),
    strength:repository<Session>(strength),
  }
}
