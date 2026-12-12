<script setup lang="ts">
import OcdQuick from './OcdQuick.vue'
import MeditationQuick from './MeditationQuick.vue'
import {progress} from './medicine-view'
import MedicineIntakes from './MedicineIntakes.vue'
import TodayWorkouts from './TodayWorkouts.vue'
import {local,showData,plan,nights} from './history'
import {computed,ref} from 'vue'
import {useRoute} from 'vue-router'
import UiIcon from '../shared/ui/UiIcon.vue'
import TodayHabits from './TodayHabits.vue'
import {habitOverview} from './today-habits'
import {sleep,duration as sleepMinutes} from '../modules/sleep'
import WeightSummary from './WeightSummary.vue'
import WellbeingCard from './WellbeingCard.vue'
import SleepEditor from './SleepEditor.vue'
const editor=ref<InstanceType<typeof SleepEditor>>()
import QuickDialog from './QuickDialog.vue'
import { current as day } from './legacy-days'
import { selected, today, title, week } from './calendar'
import { shift } from '../shared/calendar'
import { duration, label, money } from '../shared/format'
const route=useRoute()
const home=computed(()=>route.name==='today')
const month=computed(()=>{
  const name=label(selected.value,{month:'long'})
  return name.charAt(0).toUpperCase()+name.slice(1)+' '+selected.value.slice(0,4)
})
const future=computed(()=>selected.value>today.value)
const popup=ref<InstanceType<typeof QuickDialog>>()
const complete=computed(()=>plan.value.filter(t=>t.row.completed).length)
const rings=computed(()=>{
  const n=plan.value.length
  const {done,total}=habitOverview.value
  const minutes=sleepMinutes(sleep.on(nights.value,selected.value))
  const {taken,planned}=progress.value
  return [
    ['сон',minutes===null?'—':duration(minutes),(minutes??0)/480,'#75b8ff','sleep'],
    ['дела',complete.value+'/'+n,complete.value/(n||1),'#ffda70','activity'],
    ['трекеры',done+'/'+total,done/(total||1),'#c49aff','habits'],
    ['лекарства',planned?taken+'/'+planned:'—',taken/(planned||1),'#67dbae','medicine']
  ] as const
})
</script>
<template>
  <header class="datebar" :class="{'finance-bar':!home}">
    <b v-if="!home" class="month">{{ month }}</b>
    <button aria-label="Предыдущий день" @click="selected=shift(selected,-1)"><UiIcon name="left"/></button>
    <b v-if="home" :class="{long:title.length>14}">{{ title }}</b>
    <time v-else :datetime="selected" :aria-label="title">{{ Number(selected.slice(-2)) }}</time>
    <button aria-label="Следующий день" @click="selected=shift(selected,1)"><UiIcon name="right"/></button>
    <button class="now" @click="selected=today">Сегодня</button>
    <button class="gear" aria-label="Данные" title="Настройки · Данные и копии" @click="showData=true">
      <UiIcon name="settings"/>
      <span v-if="!local" class="demo">Демо</span>
    </button>
  </header>
  <template v-if="home">
    <section v-if="!future" class="rings">
      <RouterLink v-for="[label,value,progress,color,target] in rings" :key="label" :to="{name:target}">
        <span :style="{'--tint':color,'--fill':Math.min(100,progress*100)+'%'}"><b :class="{large:value.length>5}">{{ value }}</b></span>{{ label }}
      </RouterLink>
    </section>
    <RouterLink v-if="plan[0]?.row.main" class="card focus" to="/activity"><small>★  Главное дело дня{{ plan[0].row.completed?' · Готово':'' }}</small>{{ plan[0]?.task.title }}</RouterLink>
    <div class="shortcuts">
      <label class="calendar">Календарь  ›<input aria-label="Календарь" type="date" :value="selected" @change="selected=($event.target as HTMLInputElement).value||selected"></label>
      <button v-if="!future" @click="popup?.open('Итоги за 7 дней')">Итоги за 7 дней  ›<br>{{ Number(week[0]?.slice(-2)) }}{{ week[0]?.slice(5,7)!==selected.slice(5,7)?'.'+week[0]?.slice(5,7):'' }}–{{ title.split(', ')[1] }}</button>
    </div>
    <div><h2>Быстрые действия</h2>
      <div class="actions">
        <button @click="popup?.open('Дело')">+ Дело</button>
        <button v-if="!future" class="green" @click="editor?.open(selected)">+ Сон</button>
        <button v-if="!future" class="gold" @click="popup?.open('Трата')">+ Трата</button>
      </div>
    </div>
    <p v-if="future">Будущий день · Доступно планирование дел</p>
  </template>
  <SleepEditor v-if="home" ref="editor"/>
  <template v-if="route.name==='finance'">
    <section v-if="!future">
      <h2>Траты за день</h2><strong>{{ money(day.expenses.reduce((s,e)=>s+e.amount,0)) }}</strong>
      <div v-for="(expense,i) in day.expenses" :key="i" class="line"><span>{{ expense.title }}</span><b>{{ money(expense.amount) }}</b></div>
      <button class="gold" @click="popup?.open('Трата')">+ Трата</button>
    </section>
  </template>
  <p v-if="future && route.name==='finance'">Записи станут доступны в этот день.</p>
  <template v-if="!future">
    <section v-if="home" class="today-body">
      <WellbeingCard/>
      <WeightSummary/>
      <TodayWorkouts/>
      <MedicineIntakes compact/>
      <MeditationQuick/>
      <OcdQuick/>
    </section>
    <TodayHabits v-if="home"/>
  </template>
  <QuickDialog ref="popup"/>
</template>

<style scoped>
.today-body :deep(.well-card){padding:0;border:none}
.today-body .today-workouts + .metric{border-top:1px solid var(--edge);margin-top:12px;padding-top:12px}
</style>
