<script setup lang="ts">
import {ref,watch} from 'vue'
import type {Weight} from '../modules/weight'
import {busy,commitWeight,local,planBaseline} from './history'

const undo=ref<Weight|null>(null)
const error=ref('')
watch(local,()=>{undo.value=null})
function removed(row:Weight){
  undo.value=row
  error.value=''
}
async function restore(){
  if(!undo.value)return
  try{
    await commitWeight({kind:'restore',row:undo.value},planBaseline())
    undo.value=null
  }catch(e){error.value=(e as Error).message}
}
defineExpose({removed})
</script>
<template>
    <section v-if="undo" class="undo" role="status">
      <div class="line">Измерение удалено<button :disabled="busy" @click="restore">Восстановить</button>
        <button aria-label="Закрыть уведомление" @click="undo=null">×</button>
      </div>
      <span v-if="error">{{error}}</span>
    </section>
</template>
<style scoped>
.undo button{background:#222634;color:inherit;font-size:12px}
.undo{position:fixed;bottom:calc(86px + var(--inset));left:50%;transform:translateX(-50%);width:min(96%,400px);box-shadow:0 6px 32px #000a;z-index:3;padding:10px;font-size:14px}
.undo button:last-child{padding:0;background:none;font-size:18px}
</style>
