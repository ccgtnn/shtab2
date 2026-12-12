<script setup lang="ts">
import {local,setMetric,showData,plan} from './history'
import {computed,ref} from 'vue'
import {useRoute} from 'vue-router'
import UiIcon from '../shared/ui/UiIcon.vue'
import TodayHabits from './TodayHabits.vue'
import {habitOverview} from './today-habits'
import DayPlan from './DayPlan.vue'
import BodyTabs from './BodyTabs.vue'
import WellbeingCard from './WellbeingCard.vue'
import SleepEditor from './SleepEditor.vue'
import SleepSummary from './SleepSummary.vue'
const editor=ref<InstanceType<typeof SleepEditor>>()
import QuickDialog from './QuickDialog.vue'
import {current as day,selected,today,title,shift,metrics,week,duration,money} from './demo'
const route=useRoute()
const home=computed(()=>route.name==='today')
const future=computed(()=>selected.value>today.value)
const popup=ref<InstanceType<typeof QuickDialog>>()
const complete=computed(()=>plan.value.filter(t=>t.row.completed).length)
const rings=computed(()=>{
  const n=plan.value.length
  const {done,total}=habitOverview.value
  const pills=Number(!!day.value.values[1])
  return [
    ['сон',duration(day.value.sleep),day.value.sleep/480,'#75b8ff','sleep'],
    ['дела',complete.value+'/'+n,complete.value/(n||1),'#ffda70','activity'],
    ['трекеры',done+'/'+total,done/(total||1),'#c49aff','habits'],
    ['таблетки',pills+'/1',pills,'#67dbae','body']
  ] as const
})
function mark(i:number){
  const m=metrics[i]!
  if(m.max===1) setMetric(i,day.value.values[i]?null:1)
  else popup.value?.open(m.label,i)
}
</script>
<template>
  <header v-if="route.name!=='activity'" class="datebar">
    <button aria-label="Предыдущий день" @click="selected=shift(selected,-1)"><UiIcon name="left"/></button>
    <b>{{ title }}</b><button class="badge" aria-label="Данные" @click="showData=true">{{ local ? "Данные" : "Демо" }}</button>
    <button aria-label="Следующий день" @click="selected=shift(selected,1)"><UiIcon name="right"/></button>
    <button class="now" @click="selected=today">Сегодня</button>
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
      <button v-if="!future" @click="popup?.open('Итоги за 7 дней')">Итоги за 7 дней  ›<br>{{ Number(week[0]?.key.slice(-2)) }}{{ week[0]?.key.slice(5,7)!==selected.slice(5,7)?'.'+week[0]?.key.slice(5,7):'' }}–{{ title.split(', ')[1] }}</button>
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
  <template v-if="route.name==='activity'">
    <DayPlan/>
    <RouterLink v-if="route.query.list!=='pile'" class="back" to="/activity/habits/discipline">Расчёт дисциплины  ›</RouterLink>
  </template>
  <SleepEditor v-if="home||route.name==='body'" ref="editor"/>
  <BodyTabs v-if="route.name==='body'"/>
  <div v-if="route.name==='body'&&!future" class="body-cards">
    <SleepSummary @edit="editor?.open(selected)"/>
    <WellbeingCard summary/>
  </div>
  <template v-if="route.name==='finance'">
    <section v-if="!future">
      <h2>Траты за день</h2><strong>{{ money(day.expenses.reduce((s,e)=>s+e.amount,0)) }}</strong>
      <div v-for="(expense,i) in day.expenses" :key="i" class="line"><span>{{ expense.title }}</span><b>{{ money(expense.amount) }}</b></div>
      <button class="gold" @click="popup?.open('Трата')">+ Трата</button>
    </section>
  </template>
  <p v-if="future && ['finance','body'].includes(String(route.name))">Записи станут доступны в этот день.</p>
  <template v-if="!future">
    <WellbeingCard v-if="home"/>
    <section v-if="home || route.name==='body'">
      <template v-for="(m,i) in metrics.slice(0,4)" :key="m.label">
        <div v-if="i!==0" class="metric" :style="{'--tone':m.color}">
          <div class="line">
            <span class="icon" :class="m.icon"><UiIcon :name="m.icon"/></span>
            <div class="caption">{{ m.label }}<p>{{ i===1?'Утренний приём':day.values[i]!=null?day.values[i]+m.unit:'Нет записи' }}</p></div>
            <button :aria-label="m.label" :aria-pressed="day.values[i]!=null" @click="mark(i)"><UiIcon :name="day.values[i]!=null?'check':'plus'"/></button>
          </div>
          <div class="heat">
            <span v-for="r in week" :key="r.key" :class="{filled:r.day?.values[i]!=null,active:r.key===selected,binary:m.max===1}" :style="m.max>1?{'--intensity':25+65*(r.day?.values[i]??0)/(i===2?Math.max(10,r.day?.values[i]??0):m.max)+'%'}:{}">{{ m.max===1?Number(r.key.slice(-2)):r.day?.values[i]??'–' }}</span>
          </div>
        </div>
      </template>
    </section>
    <TodayHabits v-if="home"/>
  </template>
  <QuickDialog v-if="route.name!=='activity'" ref="popup"/>
</template>

<style scoped>
.body-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.body-cards :deep(section){padding:12px;border-radius:16px;display:flex;flex-direction:column;justify-content:space-between}
.body-cards :deep(strong){font-size:clamp(16px,5vw,20px)}
.body-cards :deep(span){font-size:11px}
.body-cards :deep(a div){gap:2px}
.body-cards :deep(i){font-size:9px;line-height:18px}
@media(max-width:350px){.body-cards{grid-template-columns:1fr}}

.rings .large{font-size:clamp(10px,2.8vw,13px);line-height:1.1;text-align:center}
</style>
