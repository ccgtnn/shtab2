<script setup lang="ts">
import { computed, ref } from 'vue'
import { type Goal, type Stage, type GoalAction } from '../modules/goals'
import { busy, commitGoal, planBaseline } from './history'

type Mode='goal'|'stage'|'archive'|'remove'|'finish'
const dialog=ref<HTMLDialogElement>()
const mode=ref<Mode>('goal')
const name=ref('')
const description=ref('')
const due=ref('')
const weight=ref(1)
const error=ref('')
const saving=ref(false)
const editing=ref(false)
let id='', stageId='', baseline=planBaseline()
const emit=defineEmits<{created:[id:string]}>()
const heading=computed(()=>({
  goal:editing.value?'Редактировать цель':'Новая цель',
  stage:editing.value?'Редактировать этап':'Новый этап',
  archive:'В архив?',remove:'Удалить этап?',finish:'Завершить цель?',
})[mode.value])
function open(kind:Mode,goal?:Goal,stage?:Stage) {
  baseline=planBaseline()
  mode.value=kind
  id=goal?.id??crypto.randomUUID()
  stageId=stage?.id??crypto.randomUUID()
  editing.value=kind==='stage'?!!stage:!!goal
  name.value=stage?.title??(kind==='stage'?'':goal?.title??'')
  description.value=goal?.description??''
  due.value=goal?.due??''
  weight.value=stage?.weight??1
  error.value=''
  dialog.value?.showModal()
}
defineExpose({open})
async function submit(){
  if(busy.value || saving.value || !dialog.value?.open)return
  let action:GoalAction
  switch(mode.value){
    case 'goal':
      action={kind:editing.value?'edit':'create',id,title:name.value,description:description.value,due:due.value||null}
      break
    case 'stage':
      action={kind:editing.value?'stage':'add',id,stage:stageId,title:name.value,weight:weight.value}
      break
    case 'remove': action={kind:'remove',id,stage:stageId}; break
    default: action={kind:mode.value,id}
  }
  try {
    saving.value=true
    await commitGoal(action,baseline)
    dialog.value?.close()
    if(action.kind==='create') emit('created',id)
  } catch(e) { error.value=e instanceof Error?e.message:'Не удалось сохранить.' }
  finally { saving.value=false }
}
</script>

<template>
  <dialog ref="dialog" data-revision-guard aria-labelledby="goal-heading" @cancel="(busy||saving) && $event.preventDefault()">
    <form @submit.prevent="submit">
      <h2 id="goal-heading">{{ heading }}</h2>
      <template v-if="mode==='goal' || mode==='stage'">
        <label>Название<input v-model="name" required pattern=".*\S.*" autocomplete="off"></label>
        <template v-if="mode==='goal'">
          <label>Описание<textarea v-model="description" rows="3" placeholder="Необязательно"/></label>
          <label>Срок<input v-model="due" type="date" min="0001-01-01" max="9999-12-31"></label>
          <button v-if="due" type="button" @click="due=''">Убрать срок</button>
        </template>
        <label v-else>Вес этапа
          <select v-model.number="weight"><option v-for="n in 3" :key="n" :value="n">{{ n }}</option></select>
        </label>
      </template>
      <template v-else>
        <b>{{ name }}</b>
        <p v-if="mode==='archive'">Этапы и связи сохранятся. Цель можно восстановить.</p>
        <p v-if="mode==='remove'">Действие нельзя отменить. Прогресс будет пересчитан.</p>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
      <button class="primary" :disabled="busy||saving">{{ mode==='archive'?'Подтвердить архивирование':mode==='remove'?'Подтвердить удаление':mode==='finish'?'Подтвердить завершение':'Сохранить' }}</button>
      <button type="button" :disabled="busy||saving" @click="dialog?.close()">Отмена</button>
    </form>
  </dialog>
</template>

<style scoped>
dialog{max-height:90dvh;overflow:auto;overflow-wrap:anywhere}
form{grid-template-columns:minmax(0,1fr)}
h2,p{margin:0}
h2{font-size:21px}
label,p{font-size:13px;color:#afb8cf}
input,textarea,select{display:block;min-height:44px;width:100%;min-width:0;margin-top:6px;padding:10px;border:1px solid var(--edge);color:inherit;background:var(--bg);border-radius:11px;font:16px system-ui;color:#f6f6fa}
[role=alert]{color:#ffadbc}
</style>
