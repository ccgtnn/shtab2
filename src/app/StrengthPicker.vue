<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import {id,kg,result,type DraftRow,type Exercise,type Identity} from './strength-view'
const props=defineProps<{options:Map<string,Identity>,previous:Map<string,{date:string,row:Exercise}>,used:DraftRow[]}>()
const emit=defineEmits<{close:[],add:[row:DraftRow]}>()
const dialog=ref<HTMLDialogElement>()
const name=ref(''),weighted=ref(true)
onMounted(()=>dialog.value?.showModal())
const available=computed(()=>Array.from(props.options.values()).filter(row=>
  !props.used.some(e=>e.exerciseId===row.exerciseId)))
const same=(e:{name:string})=>e.name.toLowerCase()===name.value.trim().toLowerCase()
const match=computed(()=>available.value.find(same))
function add(row?:Identity){
  if(!row&&(!name.value.trim()||props.used.some(same)))return
  const prior=row?props.previous.get(row.exerciseId)?.row:undefined
  emit('add',{
    exerciseId:row?.exerciseId??id(),name:row?.name??name.value.trim(),
    weight:(row?.weighted??weighted.value)?(prior?.grams?kg(prior.grams):''):null,
    sets:[{id:id(),reps:prior?.sets[0]?.reps??8}],
  })
}
</script>
<template>
  <dialog ref="dialog" data-revision-guard aria-label="Добавление упражнения" @close="emit('close')">
    <div class="line"><h2>Добавить упражнение</h2><button aria-label="Закрыть" @click="emit('close')">×</button></div>
    <form @submit.prevent="add(match)">
      <label>Название<input v-model="name" placeholder="Например, жим лёжа" required></label>
      <div class="actions" v-if="!match">
        <button type="button" :aria-pressed="weighted" @click="weighted=true">С весом</button>
        <button type="button" :aria-pressed="!weighted" @click="weighted=false">Без веса</button>
      </div>
      <p v-if="used.some(same)">Уже есть в тренировке</p>
      <button class="green" :disabled="!name.trim()||used.some(same)">{{match?'Выбрать из истории':'Добавить своё'}}</button>
    </form>
    <template v-if="available.length">
      <h3>Из истории</h3>
      <button class="option" v-for="row in available" :key="row.exerciseId" @click="add(row)">
        {{row.name}}<span v-if="previous.has(row.exerciseId)">{{result(previous.get(row.exerciseId)!.row)}}</span>
      </button>
    </template>
  </dialog>
</template>
<style scoped>
dialog{width:min(95%,370px);max-height:85dvh;overflow-wrap:anywhere}
form{margin-top:14px}
h3{font-size:15px;margin:18px 0 4px}
button:not(.green):not([aria-pressed=true]){background:#222734;color:inherit}
.option{width:100%;text-align:left;margin-top:8px;padding:10px 12px;overflow-wrap:anywhere}
span{display:block;color:var(--soft);font-size:12px;margin-top:3px}
</style>
