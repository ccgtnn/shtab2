<script setup lang="ts">
import WeekSummary from './WeekSummary.vue'
import {parseTaskId} from '../modules/tasks'
import {busy,commitPlan,planBaseline,local,setMetric,setSleep,detailedEntry} from './history'
import {ref,computed} from 'vue'
import {current,selected,metrics,duration,title} from './demo'
const popup=ref<HTMLDialogElement>()
const kind=ref('')
const error=ref('')
let baseline=planBaseline()
const metric=ref(-1)
const name=ref('')
const value=ref('')
const selectedMetric=computed(()=>metrics[metric.value])
const detailed=computed(()=>kind.value==='Сон' ? detailedEntry('sleep') :
  metric.value===0 && detailedEntry('wellbeing'))
function open(action:string,index=-1) {
  baseline=planBaseline()
  error.value=''
  metric.value=index
  kind.value=action
  name.value=''
  value.value=action==='Сон' ? (current.value.sleep?duration(current.value.sleep):'8:00') :
    String(current.value.values[index]??'')
  popup.value?.showModal()
}
async function save(){
  if(detailed.value)return
  const n=Number(value.value.replace(',','.'))
  if(kind.value==='Дело') {
    try {
      await commitPlan({kind:'create',id:parseTaskId(crypto.randomUUID()),title:name.value.trim(),date:selected.value},baseline)
    } catch(e) {
      error.value=e instanceof Error?e.message:'Не удалось сохранить дело.'
      return
    }
  }
  else if(kind.value==='Сон') {
    const [h,m]=value.value.split(':')
    setSleep(Number(h)*60+Number(m))
  } else if(kind.value==='Трата') current.value.expenses.push({title:name.value.trim(),amount:Math.round(n*100)})
  else if(metric.value>=0) setMetric(metric.value,n)
  popup.value?.close()
}
defineExpose({open})
</script>
<template>
  <dialog ref="popup" @close="kind=''" :data-revision-guard="kind==='Дело' || kind==='Итоги за 7 дней' ? '' : undefined" aria-labelledby="dialog-label">
    <form @submit.prevent="save">
      <div class="line"><h2 id="dialog-label">{{ kind }}</h2><button type="button" aria-label="Закрыть" @click="popup?.close()">✕</button></div>
      <p>{{ title }} · {{ local ? 'На телефоне' : 'Демо без сохранения' }}</p>
      <WeekSummary v-if="kind==='Итоги за 7 дней'"/>
      <p v-else-if="detailed">Здесь есть подробная запись. Быстрый ввод для неё недоступен.</p>
      <template v-else>
        <label v-if="kind==='Дело'||kind==='Трата'">Название<input v-model="name" required maxlength="60" pattern=".*\S.*" autocomplete="off"></label>
        <label v-if="kind==='Сон'">Длительность, часы:минуты<input v-model="value" required pattern="(0?[0-9]|1[0-9]|2[0-3]):[0-5][0-9]" placeholder="7:40"></label>
        <label v-if="kind==='Трата'">Сумма, ₽<input v-model="value" required inputmode="decimal" pattern="[0-9]{1,8}([.,][0-9]{1,2})?"></label>
        <label v-if="selectedMetric">Значение{{ selectedMetric.unit }}<input v-model="value" type="text" required inputmode="numeric" pattern="[0-9]{1,4}"></label>
        <p v-if="error" role="alert">{{ error }}</p>
        <button class="primary" :disabled="(kind==='Дело' && busy) || (kind==='Трата' && !(Number(value.replace(',','.'))>0)) || (kind==='Сон' && /^0{1,2}:00$/.test(value)) || (!!selectedMetric && (Number(value)>selectedMetric.max || Number(value)<(metric===3 || metric===0?0:1)))">Сохранить</button>
        <button v-if="metric>=0 && current.values[metric]!=null" type="button" @click="setMetric(metric,null);popup?.close()">Снять отметку</button>
      </template>
    </form>
  </dialog>
</template>
