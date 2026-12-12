<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import type {HomeSet} from '../modules/workouts'
import {names,type Kind} from './home-view'
import {commitHome,exercises,planBaseline} from './history'
import { label } from '../shared/format'

const props=defineProps<{managed?:boolean,initialId?:string,date:string,kind:Kind}>()
defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement>()
onMounted(()=>{
  const initial=rows.value.find(row=>row.id===props.initialId)
  if(initial)select(initial)
  dialog.value?.showModal()
})
const rows=computed(()=>exercises.value.home.filter(r=>r.date===props.date&&r.exercise===props.kind))
const active=ref<HomeSet>(),deleted=ref<HomeSet>(),count=ref(1),error=ref(''),saving=ref(false)
let baseline=planBaseline()
function select(row:HomeSet){
  active.value=row
  count.value=row.reps
  error.value=''
  baseline=planBaseline()
}
async function save(action:'edit'|'remove'|'restore'){
  const row=action==='restore'?deleted.value:active.value
  if(!row||saving.value)return
  if(action==='edit'&&(!Number.isInteger(count.value)||count.value<1||count.value>9999)){
    error.value='Введите целое число от 1 до 9999.'
    return
  }
  saving.value=true
  error.value=''
  try{
    await commitHome(action,action==='edit'?{...row,reps:count.value}:row,baseline)
    if(action==='remove')deleted.value=row
    if(action==='restore')deleted.value=undefined
    active.value=undefined
    baseline=planBaseline()
  }catch(e){error.value=(e as Error).message}
  finally{saving.value=false}
}
function confirmRemoval(){return window.confirm('Удалить запись?')}
</script>
<template>
  <dialog ref="dialog" data-revision-guard aria-label="Подходы" @close="$emit('close')" @cancel="saving&&$event.preventDefault()">
    <div class="line">
      <div><h2>{{names[kind]}}</h2><p>Подходы за {{label(date)}}</p></div>
      <button aria-label="Закрыть" :disabled="saving" @click="dialog?.close()">×</button>
    </div>
    <p v-if="!rows.length">За этот день подходов нет</p>
    <template v-for="(row,i) in rows" :key="row.id">
      <button class="row" :aria-pressed="active?.id===row.id" :disabled="saving" @click="select(row)">
        Подход {{i+1}} · {{row.reps}} повт.
      </button>
      <form v-if="active?.id===row.id" @submit.prevent="save('edit')">
        <input v-model.number="count" type="number" inputmode="numeric" min="1" max="9999" required aria-label="Количество повторений">
        <div class="actions">
          <button v-for="n in [-5,-1,1,5]" :key="n" type="button" :disabled="saving" @click="count=Math.min(9999,Math.max(1,Number(count)+n))">{{n>0?'+':''}}{{n}}</button>
        </div>
        <div class="actions">
          <button class="remove" type="button" :disabled="saving" @click="(!managed || confirmRemoval()) && save('remove')">Удалить</button>
          <button class="green" :disabled="saving">Сохранить</button>
        </div>
      </form>
    </template>
    <button v-if="deleted" class="row green" :disabled="saving" @click="save('restore')">Восстановить · {{deleted.reps}} повт.</button>
    <p v-if="error" role="alert">{{error}}</p>
  </dialog>
</template>
<style scoped>
dialog{width:min(95%,370px);max-width:95vw;padding:19px;max-height:85dvh}
h2{font-size:22px}
button{background:#202532;color:inherit;font-size:13px}
.row{margin-top:12px;width:100%}
form{gap:10px;margin-top:6px}
input{text-align:center;color:var(--mint);font-weight:700;font-size:28px;background:#202532}
.remove,[role=alert]{color:#ff97af}
button.green{color:var(--mint);background:#19312e}
</style>
