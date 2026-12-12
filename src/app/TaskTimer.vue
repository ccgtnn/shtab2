<script setup lang="ts">
import UiIcon from '../shared/ui/UiIcon.vue'
import { computed, ref, watch } from 'vue'
import { parseTaskId, timerIssue, type TaskOccurrence } from '../modules/tasks'
import { selected, today } from './calendar'
import { activeTasks, plan, busy, commitPlan, planBaseline } from './history'
import { endOptions } from './timer-end'
import { clock, duration, formatTime, keyOf, running } from './timer-view'

const props = defineProps<{row?:TaskOccurrence, title?:string, editing?:boolean}>()
const emit = defineEmits<{error:[message:string]}>()
const current = computed(()=>!!running.value && !!props.row && keyOf(running.value)===keyOf(props.row))
const ms = computed(()=>duration(props.row))
const issue = computed(()=>running.value && timerIssue(running.value,clock.value))
const inPlan = computed(()=>running.value && plan.value.some(({row})=>keyOf(row)===keyOf(running.value!)))
const activeTitle = computed(()=>activeTasks.value.tasks.find(t=>t.id===running.value?.taskId)?.title)
const dialog = ref<HTMLDialogElement>()
const end = ref('')
const error = ref('')
const zone = ref('UTC')
const choice = ref<number>()
const options = computed(()=>end.value ? endOptions(end.value,zone.value) : [])
const manualEnd = computed(()=>options.value.length===1 ? options.value[0]?.stamp : choice.value)
watch(end,()=>{ choice.value = undefined; error.value = '' },{flush:'sync'})
let baseline = planBaseline()

function dateTime(stamp:number) {
  const local = new Date(stamp)
  return new Date(stamp-local.getTimezoneOffset()*60000).toISOString().slice(0,19)
}
function review() {
  if (!running.value) return
  baseline = planBaseline()
  zone.value = Intl.DateTimeFormat().resolvedOptions().timeZone
  choice.value = undefined
  end.value = dateTime(Math.max(running.value.start,Date.now()))
  error.value = ''
  dialog.value?.showModal()
}
watch(()=>running.value?.id,()=>dialog.value?.close())

async function toggle() {
  emit('error','')
  try {
    if (running.value && (!props.row || current.value)) {
      await commitPlan({kind:'stop',id:running.value.id})
    } else if (props.row) {
      const {taskId,origin} = props.row
      await commitPlan({kind:'start',taskId,origin,id:parseTaskId(crypto.randomUUID()),
        zone:Intl.DateTimeFormat().resolvedOptions().timeZone})
    }
  } catch(e) { emit('error',e instanceof Error ? e.message : 'Ошибка таймера') }
}

async function confirm(full:boolean) {
  const s = running.value
  if (!s) return
  try {
    const stamp = full ? Math.max(s.start,Date.now()) : manualEnd.value
    if (stamp===undefined) return
    await commitPlan({kind:'stop',id:s.id,end:stamp},baseline)
    dialog.value?.close()
    emit('error','')
  } catch(e) { error.value = e instanceof Error ? e.message : 'Не удалось сохранить время' }
}
</script>

<template>
  <template v-if="row">
    <button class="toggle" v-if="row.date===today && !row.completed" :class="{active:current}" :disabled="busy"
      :aria-label="(current?'Пауза ':'Запустить ')+title" @click="toggle">
      <UiIcon :name="current?'pause':'play'"/><small v-if="ms || current">{{ formatTime(ms) }}</small>
    </button>
    <small v-else-if="ms">{{ formatTime(ms) }}</small>
  </template>
  <section v-else-if="ms || running" class="total" aria-label="Время дня">
    <div class="line"><span>{{ selected===today?'Затрачено сегодня':'Затрачено за день' }}</span>
      <strong>{{ formatTime(ms) }}</strong>
    </div>
    <div v-if="running && (selected!==today || editing || issue || !inPlan)" class="line">
      <span>Таймер идёт · {{ activeTitle }}</span>
      <button v-if="!issue" class="active" aria-label="Остановить активный таймер" :disabled="busy" @click="toggle"><UiIcon name="pause"/> {{ formatTime(duration(running)) }}</button>
    </div>
    <button v-if="issue" class="review" @click="review">{{ issue==='clock'?'Проверьте часы':'Таймер всё ещё идёт?' }} · Уточнить окончание</button>
    <dialog ref="dialog" data-revision-guard aria-labelledby="review-title">
      <form v-if="running" @submit.prevent="confirm(false)">
        <h2 id="review-title">Уточнить окончание</h2>
        <b>{{ activeTitle }}</b>
        <p v-if="issue==='clock'">Часы переведены назад. Исправьте системное время или подтвердите нулевую длительность.</p>
        <p v-else>Таймер идёт {{ formatTime(clock-running.start) }}. Когда вы закончили?</p>
        <span>Начало · {{ new Date(running.start).toLocaleString('ru-RU',{timeZone:zone}) }}</span>
        <label>Окончание по местному времени · {{ zone }}
          <input v-model="end" type="datetime-local" required step="1">
        </label>
        <p v-if="end && !options.length" role="alert">Такого времени в зоне {{ zone }} нет из-за перевода часов. Выберите другое время.</p>
        <fieldset v-if="options.length>1">
          <legend>Этот час повторяется. Выберите время</legend>
          <label v-for="(option,index) in options" :key="option.stamp">
            <input v-model="choice" type="radio" name="offset" :value="option.stamp">
            {{ index===0?'Первый':'Второй' }} вариант · {{ option.offset }}
          </label>
        </fieldset>
        <p v-if="error" role="alert">{{ error }}</p>
        <button class="primary" :disabled="busy || manualEnd===undefined">Сохранить окончание</button>
        <button type="button" :disabled="busy" @click="confirm(true)">{{ issue==='clock'?'Подтвердить 0:00':'Учесть всё до сейчас' }}</button>
        <button type="button" @click="dialog?.close()">Оставить таймер включённым</button>
      </form>
    </dialog>
  </section>
</template>

<style scoped>
button,small,strong{font-variant-numeric:tabular-nums}
button,small{font-size:12px;flex-shrink:0}
button{border-radius:11px;padding:0 9px}
button:not(.primary){background:#29233e;color:var(--purple)}
button.toggle{display:grid;place-items:center;padding:0 3px;background:#202532;min-width:44px;min-height:44px}
.toggle small{font-size:11px}
button.toggle.active{background:#443761}
.total{padding:10px 15px}
.line{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;color:#aeb6c9}
.line+.line,.review{margin-top:8px}
strong{font-size:24px;color:var(--mint)}
.review{width:100%}
dialog{background:#191d28;overflow-wrap:anywhere}
form{grid-template-columns:minmax(0,1fr);font-size:14px}
form button,label{font-size:14px}
h2,p{margin:0}
label,form span{color:#aeb6c9}
input{min-width:0;min-height:44px}
fieldset{min-width:0;margin:0;border:1px solid var(--edge);border-radius:12px}
fieldset label{display:flex;gap:8px;align-items:center;min-height:44px}
fieldset input{width:18px;min-height:18px;margin:0;accent-color:var(--purple)}
[role=alert]{color:#ffadbc}
</style>
