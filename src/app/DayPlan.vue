<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { dateText, usePlanLists } from './plan-lists'
import UiIcon from '../shared/ui/UiIcon.vue'
import ActivityTabs from './ActivityTabs.vue'
import TaskTimer from './TaskTimer.vue'
import { usePlanClock } from './timer-view'
import PlanEditor from './PlanEditor.vue'
import { selected, today, title } from './calendar'
import { shift } from '../shared/calendar'
import { busy, commitPlan, plan, showData } from './history'
import type { PlanEdit } from './plan-actions'

usePlanClock()
const editing = ref(false)
const editor = ref<InstanceType<typeof PlanEditor>>()
const error = ref('')
const complete = computed(() => plan.value.filter(item => item.row.completed).length)
const route = useRoute()
const inPile = computed(() => route.query.list === 'pile')
const {pile, lists, inbox, more, expand, moreLate, expandLate} = usePlanLists()
const groups = computed(() => inPile.value ? inbox.value : lists.value)
watch([selected,inPile], () => { error.value = '' })
watch(inPile, () => window.scrollTo(0,0))

async function run(edit: PlanEdit) {
  error.value = ''
  try { await commitPlan(edit) }
  catch (e) { error.value = e instanceof Error ? e.message : 'Не удалось изменить дело.' }
}
</script>

<template>
  <div class="plan">
    <header>
      <div class="tools">
        <RouterLink v-if="inPile" class="back" to="/activity">‹  К плану</RouterLink>
        <label v-else class="calendar">{{ title }}
          <input aria-label="Календарь" type="date" min="0001-01-01" :value="selected" max="9999-12-31"
            @change="selected=($event.target as HTMLInputElement).value || selected">
        </label>
        <button role="switch" :aria-checked="editing" @click="editing=!editing">Правка <span/></button>
        <button aria-label="Настройки" @click="showData=true"><UiIcon name="settings"/></button>
      </div>
      <ActivityTabs v-if="!inPile"/>
      <p v-if="error" role="alert">{{ error }}</p>
    </header>
    <template v-if="inPile">
      <div class="summary"><h1>Куча</h1>
        <button class="primary" aria-label="Добавить дело" @click="editor?.open(undefined,null)"><UiIcon name="plus"/></button>
      </div>
      <p>Дела без даты. Выбери, что сделать сегодня.</p>
    </template>
    <template v-else>
      <div class="summary" aria-label="Дни и прогресс" role="group">
        <button aria-label="Предыдущий день" :disabled="selected<='0001-01-01'" @click="selected=shift(selected,-1)"><UiIcon name="left"/></button>
        <button @click="selected=today">Сегодня</button>
        <button aria-label="Следующий день" :disabled="selected>='9999-12-31'" @click="selected=shift(selected,1)"><UiIcon name="right"/></button>
        <b>{{ complete }}/{{ plan.length }}</b>
        <button class="primary" aria-label="Добавить дело" @click="editor?.open()"><UiIcon name="plus"/></button>
      </div>
      <progress aria-label="План дня" :max="plan.length || 1" :value="complete"/>
      <TaskTimer :editing="editing" @error="error=$event"/>
      <section v-if="!plan.length">На эту дату дел пока нет</section>
    </template>
    <template v-for="(group,index) in groups" :key="group.kind+group.label">
      <h2 v-if="group.kind==='future' && groups[index-1]?.kind!=='future'">Предстоящие дела</h2>
      <RouterLink v-if="group.kind==='link'" class="back" to="/activity?list=pile">Куча ({{ pile.length }})</RouterLink>
      <section v-else :class="{featured:group.kind==='main'}" :aria-label="group.kind==='future'?dateText(group.label):group.label">
        <h2 v-if="inPile">Входящие <b>{{ pile.length }}</b></h2>
        <h2 v-else-if="group.kind==='future'">{{ dateText(group.label) }}</h2>
        <h2 v-else-if="group.kind!=='day'">{{ group.kind==='main'?'★  ':'' }}{{ group.label }}</h2>
        <p v-if="inPile && !pile.length">Куча пуста</p>
        <div v-for="{row,task} in group.items" :key="task.id+row.origin" class="task">
          <div class="copy"><div>{{ task.title }}</div>
            <p>
              <template v-if="group.kind==='late' && row.date">{{ dateText(row.date) }}</template>
              <template v-else>{{ !row.date?'Без даты':row.completed?'Готово':'В плане' }}</template>
              <template v-if="group.kind!=='day' && group.kind!=='main' && row.originalDate && row.originalDate!==row.date"> · из {{ dateText(row.originalDate) }}</template>
              <span v-if="task.repeat" title="Перенос и выполнение только для этого повтора"> · ↻ {{ task.repeat.everyDays===1?'ежедневно':task.repeat.everyDays+' дн.' }}</span>
            </p>
          </div>
          <button v-if="group.kind!=='day' && group.kind!=='main' && !editing" :disabled="busy" :aria-label="'На сегодня '+task.title" @click="run({kind:'date',row,date:today})"><UiIcon name="calendarArrow"/></button>
          <TaskTimer v-if="!editing && (group.kind==='day' || group.kind==='main')" :row="row" :title="task.title" @error="error=$event"/>
          <template v-if="editing && !task.archived">
            <button v-if="group.kind==='day' && !row.main" :aria-label="'Сделать главным '+task.title" :disabled="busy" @click="run({kind:'main',row})">☆</button>
            <button :aria-label="'Редактировать '+task.title" @click="editor?.open({row,task})"><UiIcon name="pencil"/></button>
          </template>
          <button v-else-if="row.date && group.kind!=='future'" :aria-label="task.title" :aria-pressed="row.completed"
            :disabled="busy || task.archived || (!row.completed && row.date>today)"
            @click="run({kind:'complete',row,completed:!row.completed})">
            <span v-if="row.completed" class="done"><UiIcon name="check"/></span>
            <span v-else class="circle"/>
          </button>
        </div>
        <button v-if="group.kind==='late' && moreLate" class="more-late" @click="expandLate">Ещё</button>
      </section>
    </template>
    <button v-if="!inPile && more" @click="expand">Ещё</button>
    <PlanEditor ref="editor"/>
  </div>
  <RouterLink v-if="!inPile" class="back" to="/activity/habits/discipline">Расчёт дисциплины  ›</RouterLink>
</template>

<style scoped>
.plan{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;font-family:Inter,system-ui,sans-serif;--purple:#c5b7ff}
header{position:sticky;top:0;z-index:2;display:grid;gap:10px;padding-top:calc(16px + env(safe-area-inset-top,0px));background:#101219}
.tools,.summary,.task{display:flex;align-items:center;gap:4px}
.tools{gap:8px}
.tools .back,h1{margin:0 auto 0 0}
.plan>p,header p,section>p{margin:0 0 5px}
header p{color:#ffadbc}
.plan>h2{margin:10px 0 0;font-size:16px;color:inherit}
h2 b{float:right}
.copy{overflow-wrap:anywhere}
button{display:grid;place-items:center;padding:0;border-radius:11px;flex-shrink:0;background:#202532}
.tools button{background:var(--panel);color:#aeb6c9}
.tools button[role=switch]{display:flex;justify-content:center;gap:7px;width:105px;font-size:12px;color:inherit}
[role=switch] span{width:32px;height:18px;padding:3px;border-radius:9px;background:#373c4b}
[role=switch] span:before{content:'';display:block;width:12px;height:12px;border-radius:50%;background:#aeb6c9}
[aria-checked=true] span{background:var(--purple)}
[aria-checked=true] span:before{transform:translateX(14px);background:#29233e}
.calendar{margin-right:auto;justify-items:start;padding:0;background:none;font-size:15px;font-weight:700}
.summary button:not(.primary){background:none;font-size:13px}
.summary b{margin-left:auto;margin-right:8px;font-size:14px}
.summary .primary{background:var(--purple)}
progress{appearance:none;width:100%;height:5px;border:none;background:var(--edge);border-radius:5px;overflow:hidden;margin:-2px 0 3px}
progress::-webkit-progress-bar{background:var(--edge)}
progress::-webkit-progress-value{background:var(--mint)}
progress::-moz-progress-bar{background:var(--mint)}
section{padding:12px 16px}
.featured{min-height:110px;background:#29233e;border-color:#443761;padding:15px 14px 15px 17px}
h2{color:var(--purple);font-size:12px;margin:0 0 8px}
.more-late{width:100%;margin-top:8px}
.task{min-height:44px}
.task+.task{margin-top:6px;padding-top:6px;border-top:1px solid var(--edge)}
.copy{flex:1;min-width:0;font-size:14px;line-height:18px;font-weight:600;color:#f6f6fa}
.copy>div{max-width:171px}
.copy p{font-size:11px;line-height:15px;font-weight:400;color:#aeb6c9;margin:4px 0 0}
.task button{font-size:23px}
.task button[aria-pressed=true]{background:#28443f}
.circle,.done{border-radius:50%;width:20px;height:20px;border:2px solid var(--purple)}
.done{display:grid;place-items:center;background:var(--mint);border:none;color:#191d27}
.done svg{width:14px;height:14px;stroke-width:3.5}
@media(max-width:360px){.tools button[role=switch]{width:91px}.tools{gap:5px}.calendar{font-size:14px}}
</style>
