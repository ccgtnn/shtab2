<script setup lang="ts">
import TodayRings from './TodayRings.vue'
import OcdQuick from './OcdQuick.vue'
import MeditationQuick from './MeditationQuick.vue'
import MedicineIntakes from './MedicineIntakes.vue'
import {sleep,duration} from '../modules/sleep'
import {times} from './sleep-view'
import {local,plan,nights} from './history'
import {computed,ref} from 'vue'
import {useRoute} from 'vue-router'
import UiIcon from '../shared/ui/UiIcon.vue'
import TodayCountdowns from './TodayCountdowns.vue'
import TodayHabits from './TodayHabits.vue'
import WellbeingCard from './WellbeingCard.vue'
import SleepEditor from './SleepEditor.vue'
const editor=ref<InstanceType<typeof SleepEditor>>()
import QuickDialog from './QuickDialog.vue'
import { current as day } from './legacy-days'
import { selected, today, title, week } from './calendar'
import { shift } from '../shared/calendar'
import { label, money } from '../shared/format'
const route=useRoute()
const home=computed(()=>route.name==='today')
const month=computed(()=>{
  const name=label(selected.value,{month:'long'})
  return name.charAt(0).toUpperCase()+name.slice(1)+' '+selected.value.slice(0,4)
})
const future=computed(()=>selected.value>today.value)
const night=computed(()=>sleep.on(nights.value,selected.value))
const interval=computed(()=>times(night.value))
const sleepLength=computed(()=>{
  const minutes=Math.round(duration(night.value)??0)
  return Math.floor(minutes/60)+' ч '+String(minutes%60).padStart(2,'0')+' мин'
})
const spent=computed(()=>day.value.expenses.reduce((s,e)=>s+e.amount,0))
const popup=ref<InstanceType<typeof QuickDialog>>()
</script>
<template>
  <header class="datebar" :class="{'finance-bar':!home}">
    <b v-if="!home" class="month">{{ month }}</b>
    <button aria-label="Предыдущий день" @click="selected=shift(selected,-1)"><UiIcon name="left"/></button>
    <b v-if="home" :class="{long:title.length>14}">{{ title }}</b>
    <time v-else :datetime="selected" :aria-label="title">{{ Number(selected.slice(-2)) }}</time>
    <button aria-label="Следующий день" @click="selected=shift(selected,1)"><UiIcon name="right"/></button>
    <button class="now" @click="selected=today">Сегодня</button>
    <button class="gear" aria-label="Настройки" title="Настройки · Данные и копии" @click="$router.push('/settings')">
      <UiIcon name="settings"/>
      <span v-if="!local" class="demo">Демо</span>
    </button>
  </header>
  <template v-if="home">
    <TodayRings v-if="!future"/>
    <RouterLink v-if="plan[0]?.row.main" class="card focus" to="/activity">
      <small><UiIcon name="star"/>Главное дело дня{{ plan[0].row.completed?' · Готово':'' }}</small>{{ plan[0]?.task.title }}
    </RouterLink>
    <div class="today-actions">
      <div class="shortcuts">
        <label class="calendar">Календарь  ›<input aria-label="Календарь" type="date" :value="selected" @change="selected=($event.target as HTMLInputElement).value||selected"></label>
        <button v-if="!future" @click="popup?.open('Итоги за 7 дней')">Итоги за 7 дней  ›<br>{{ Number(week[0]?.slice(-2)) }}{{ week[0]?.slice(5,7)!==selected.slice(5,7)?'.'+week[0]?.slice(5,7):'' }}–{{ title.split(', ')[1] }}</button>
      </div>
      <div class="actions">
        <button @click="popup?.open('Дело')">+ Дело</button>
        <button v-if="!future && night" class="sleep-action" aria-label="Изменить сон" @click="editor?.open(selected)">
          <span v-if="night.kind==='interval'">{{interval.bed}} → {{interval.wake}}</span>
          {{sleepLength}}
        </button>
        <button v-else-if="!future" class="green" @click="editor?.open(selected)">+ Сон</button>
        <button v-if="!future" class="gold" @click="popup?.open('Трата')">+ Трата</button>
        <span v-if="!future && spent" class="daily-expense">−{{money(spent)}}</span>
      </div>
    </div>
    <p v-if="future">Будущий день · Доступно планирование дел</p>
  </template>
  <SleepEditor v-if="home" ref="editor"/>
  <template v-if="route.name==='finance'">
    <section v-if="!future">
      <h2>Траты за день</h2><strong>{{ money(spent) }}</strong>
      <div v-for="(expense,i) in day.expenses" :key="i" class="line"><span>{{ expense.title }}</span><b>{{ money(expense.amount) }}</b></div>
      <button class="gold" @click="popup?.open('Трата')">+ Трата</button>
        <span v-if="!future && spent" class="daily-expense">−{{money(spent)}}</span>
    </section>
  </template>
  <p v-if="future && route.name==='finance'">Записи станут доступны в этот день.</p>
  <template v-if="!future">
    <section v-if="home" class="today-body">
      <WellbeingCard/>
      <MedicineIntakes compact/>
      <MeditationQuick/>
      <OcdQuick/>
    </section>
    <TodayHabits v-if="home"/>
  </template>
  <TodayCountdowns v-if="home"/>
  <QuickDialog ref="popup"/>
</template>

<style src="./today.css"></style>
