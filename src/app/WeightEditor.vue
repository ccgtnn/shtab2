<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import {parseKilograms,weight,type Weight} from '../modules/weight'
import {busy,commitWeight,measurements,planBaseline} from './history'
import { today } from './calendar'
import {kilograms} from './weight-view'
import { label } from '../shared/format'

const props=defineProps<{initial:Weight|null,day:string}>()
const emit=defineEmits<{close:[],removed:[row:Weight],saved:[date:string]}>()
const baseline=planBaseline()
const initialRows=measurements.value
const id=props.initial?.id??crypto.randomUUID()
const date=ref(props.initial?.date??props.day)
const input=ref(props.initial?kilograms(props.initial.grams):'')
const confirm=ref(false),error=ref('')
const dialog=ref<HTMLDialogElement>()
const grams=computed(()=>parseKilograms(input.value))
const problem=computed(()=>{
  if(!date.value||date.value.length!==10||date.value.startsWith('0000'))return 'Выберите дату.'
  if(date.value>today.value)return 'Нельзя записать вес за будущую дату.'
  const other=weight.on(initialRows,date.value)
  if(other&&other.id!==id)return 'За эту дату уже есть измерение. Выберите другую дату или измените запись в истории.'
  if(input.value&&grams.value===null)return 'Введите вес больше нуля, до трёх знаков после запятой.'
  return ''
})
async function save(){
  if(busy.value)return
  try{
    if(confirm.value&&props.initial){
      await commitWeight({kind:'remove',id},baseline)
      emit('removed',props.initial)
    }else{
      if(problem.value||grams.value===null)return
      const row={id,date:date.value,grams:grams.value}
      await commitWeight(props.initial?{kind:'edit',id,row}:{kind:'create',row},baseline)
      emit('saved',date.value)
    }
    dialog.value?.close()
  }catch(e){error.value=(e as Error).message}
}
onMounted(()=>dialog.value?.showModal())
</script>
<template>
  <dialog ref="dialog" aria-labelledby="mass-title" data-revision-guard @close="emit('close')" @cancel="busy&&$event.preventDefault()">
    <form @submit.prevent="save">
      <h2 id="mass-title">{{confirm?'Удалить измерение?':initial?'Изменить запись веса':'Записать вес'}}</h2>
      <p v-if="confirm&&initial">{{label(initial.date,{day:'numeric',month:'long',year:'numeric'})}} · {{kilograms(initial.grams)}} кг</p>
      <template v-else>
        <label>Дата измерения
          <span class="calendar-field">
            {{date && date.length===10 ? label(date,{day:'numeric',month:'long',year:'numeric'}) : 'Выберите дату'}}
            <input aria-label="Дата измерения" v-model="date" type="date" min="0001-01-01" :max="today" required>
          </span>
        </label>
        <label>Вес, кг<input v-model="input" placeholder="Введите значение" type="text" inputmode="decimal" autocomplete="off" required></label>
      </template>
      <span v-if="error||(!confirm&&problem)" role="alert">{{error||problem}}</span>
      <div class="buttons">
        <button type="button" :disabled="busy" @click="confirm?confirm=false:dialog?.close()">Отмена</button>
        <button class="save" :disabled="busy||(!confirm&&(!!problem||grams===null))">{{confirm?'Да, удалить':'Сохранить'}}</button>
      </div>
      <button type="button" class="remove" v-if="initial&&!confirm" :disabled="busy" @click="confirm=true">Удалить измерение</button>
    </form>
  </dialog>
</template>
<style scoped>
dialog{width:min(95%,370px);max-height:94dvh;overflow:auto;overscroll-behavior:contain}
form{grid-template-columns:minmax(0,1fr);gap:13px}
h2{font-size:22px;margin:0}
label{font-size:12px;color:var(--soft)}
input{color:#f4f5fa;min-width:0;min-height:44px;padding:10px 12px;font-variant-numeric:tabular-nums}
.calendar-field{display:flex;align-items:center;position:relative;margin-top:6px;min-height:44px;background:var(--bg);border:1px solid var(--edge);border-radius:10px;color:#f4f5fa;padding:0 12px;font-size:15px}
.calendar-field:focus-within{border-color:var(--mint)}
.calendar-field input{position:absolute;inset:0;opacity:0;height:100%;margin:0}
.calendar-field input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;cursor:pointer}
@media(pointer:fine){.calendar-field input:focus{opacity:1}}
.buttons{display:grid;grid-template-columns:2fr 3fr;gap:8px}
button{background:#222634;color:inherit;font-size:13px}
.save{background:#19312e;color:var(--mint)}
.remove{background:none;color:#ffa5b4}
[role=alert]{color:#ffbaba;font-size:13px}
</style>
