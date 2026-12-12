import {defineAsyncComponent,ref,type Component} from 'vue'
import LoadFailure from './LoadFailure.vue'

export const routeFailed=ref(false)
export function lazy<T extends Component>(load:()=>Promise<{default:T}>){
  return defineAsyncComponent<T>({loader:load,errorComponent:LoadFailure})
}
