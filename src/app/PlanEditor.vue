<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { parseTaskId, type Task, type TaskOccurrence } from '../modules/tasks'
import { selected, shift, today } from './demo'
import { commitPlan, planBaseline } from './history'
import type { PlanEdit } from './plan-actions'

type Item = { task: Task, row: TaskOccurrence }
const repeat = ref('none')
const interval = ref<number | string>(2)
const dialog = ref<HTMLDialogElement>()
const item = shallowRef<Item>()
const name = ref('')
const date = ref<string | null>(null)
const saving = ref(false)
const confirming = ref(false)
const error = ref('')
let baseline = planBaseline()
const dateLabel = computed(() => date.value
  ? new Date(date.value+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'})
  : 'Без даты · Куча')

function fitKeyboard() {
  const viewport = window.visualViewport
  if (!dialog.value || !viewport) return
  dialog.value.style.height = viewport.height + 'px'
  dialog.value.style.top = viewport.offsetTop + 'px'
}

function stopFitting() {
  window.visualViewport?.removeEventListener('resize', fitKeyboard)
  window.visualViewport?.removeEventListener('scroll', fitKeyboard)
}
onUnmounted(stopFitting)

function open(target?: Item, initial: string | null = selected.value) {
  baseline = planBaseline()
  item.value = target
  name.value = target?.task.title ?? ''
  date.value = target ? target.row.date : initial
  repeat.value = 'none'
  interval.value = 2
  confirming.value = false
  error.value = ''
  dialog.value?.showModal()
  fitKeyboard()
  window.visualViewport?.addEventListener('resize', fitKeyboard)
  window.visualViewport?.addEventListener('scroll', fitKeyboard)
  if (dialog.value) dialog.value.scrollTop = 0
}
defineExpose({ open })

async function save() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const fields = { title: name.value.trim(), date: date.value }
    let edit: PlanEdit
    if (!item.value) {
      const id = parseTaskId(crypto.randomUUID())
      if (repeat.value === 'none') edit = { kind:'create', id, ...fields }
      else {
        if (!fields.date) throw Error('Выберите дату начала повтора.')
        edit = { kind:'create', id, title:fields.title, date:fields.date,
          everyDays:repeat.value === 'daily' ? 1 : Number(interval.value) }
      }
    }
    else if (confirming.value) edit = { kind: 'archive', row: item.value.row }
    else edit = { kind: 'edit', row: item.value.row, ...fields }
    await commitPlan(edit, baseline)
    dialog.value?.close()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не удалось сохранить дело.'
  } finally { saving.value = false }
}
</script>

<template>
  <dialog ref="dialog" data-revision-guard @close="stopFitting" aria-labelledby="plan-title" @cancel="saving && $event.preventDefault()">
    <form :class="{new:!item}" @submit.prevent="save">
      <button type="button" class="back" :disabled="saving" @click="dialog?.close()">‹  Назад</button>
      <h1 id="plan-title">{{ confirming?'В архив?':item?'Редактировать дело':'Новое дело' }}</h1>
      <template v-if="confirming && item">
        <section>{{ item.task.title }}
          <p>{{ item.task.repeat?'Вся серия уйдёт в архив.':'Дело уйдёт в архив.' }} Выполненные дела останутся в истории.</p>
        </section>
      </template>
      <template v-else>
        <p v-if="item">{{ !item.row.date?'Куча':item.row.main?'Главное дело':'В плане' }}{{ item.task.repeat?' · Название и архивирование — для всей серии. Перенос и выполнение — только для этого повтора.':'' }}</p>
        <section>
          <label>Название<input v-model="name" required pattern=".*\S.*" autocomplete="off" placeholder="Введите название"></label>
        </section>
        <section>
          <label>{{ item?'Дата':'Когда' }}
            <span class="calendar">{{ dateLabel }}<input type="date" aria-label="Дата дела" :disabled="item?.row.completed"
              :value="date ?? ''" min="0001-01-01" max="9999-12-31"
              @change="date=($event.target as HTMLInputElement).value || null"></span>
          </label>
          <p v-if="item?.row.completed">Для переноса сначала отмените выполнение.</p>
          <div v-else class="choices">
            <button type="button" @click="date=today">Сегодня</button>
            <button type="button" @click="date=shift(today,1)">Завтра</button>
            <button type="button" @click="date=null">Без даты</button>
          </div>
        </section>
        <section v-if="!item">
          <label>Повтор
            <select v-model="repeat">
              <option value="none">Без повтора</option>
              <option value="daily">Ежедневно</option>
              <option value="custom">Каждые N дней</option>
            </select>
          </label>
          <label v-if="repeat==='custom'">Интервал в днях
            <input v-model.number="interval" type="number" inputmode="numeric" min="1" step="1" required>
          </label>
          <p v-if="repeat!=='none'">{{ date?'Перенос и выполнение относятся к одному повтору.':'Укажите дату начала повтора.' }}</p>
        </section>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button type="submit" class="primary" :disabled="saving || (!confirming && !name.trim()) || (!item && repeat!=='none' && !date)">{{ confirming?'Подтвердить архивирование':'Сохранить' }}</button>
        <button type="button" :disabled="saving" @click="confirming?confirming=false:dialog?.close()">Отмена</button>
      </div>
      <button v-if="item && !confirming" type="button" :disabled="saving" @click="confirming=true">В архив</button>
    </form>
  </dialog>
</template>

<style scoped>
dialog{width:min(100%,480px);height:100dvh;max-height:100dvh;max-width:100%;margin:0 auto;border:none;border-radius:0;background:#101219;padding:calc(20px + env(safe-area-inset-top,0px)) clamp(16px,5.13vw,22px) calc(24px + var(--inset));overflow:auto;overscroll-behavior:contain}
select{width:100%;min-height:44px;background:#202532;color:#f6f6fa;border:none;border-radius:10px;padding:0 10px;font-size:15px}
form{overflow-wrap:anywhere;grid-template-columns:minmax(0,1fr);font-family:Inter,system-ui,sans-serif}
.new{gap:12px}
h1{font-size:clamp(25px,8.2vw,32px);letter-spacing:-.8px;margin:0;line-height:1.25}
.new h1{font-size:25px}
.back{width:92px}
button{border-radius:11px;font-size:13px}
button:not(.primary){background:var(--panel)}
section{padding:15px}
label{font-size:12px;color:#aeb6c9;font-weight:600}
label input,.calendar{font-size:17px;background:none;padding:0;border:none;color:#f6f6fa;font-weight:600;justify-items:start}
label input{min-height:44px;margin:0}
form>p{margin:0}
form:not(.new) .primary{min-height:48px}
form.new .back{width:135px;background:#202532}
.choices,.actions{display:grid;gap:8px;grid-template-columns:repeat(3,minmax(0,1fr))}
.choices button{font-size:12px;padding:0 3px;background:#202532}
.actions{grid-template-columns:minmax(0,1fr);gap:12px}
.new .choices button{color:inherit;font-size:13px}
.new .actions{grid-template-columns:1fr 2fr}
.new .actions .primary{order:1}
[role=alert]{color:#ffadbc}
</style>
