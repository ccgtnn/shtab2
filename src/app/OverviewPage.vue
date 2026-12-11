<script setup lang="ts">
import {local,setMetric,showData} from './history'
import {computed,ref,onMounted,onUnmounted} from 'vue'
import {useRoute} from 'vue-router'
import UiIcon from '../shared/ui/UiIcon.vue'
import QuickDialog from './QuickDialog.vue'
import {current as day,selected,today,title,shift,dateKey,metrics,week,duration,money} from './demo'
const route=useRoute()
const home=computed(()=>route.name==='today')
const future=computed(()=>selected.value>today.value)
const popup=ref<InstanceType<typeof QuickDialog>>()
const complete=computed(()=>day.value.tasks.filter(t=>t.done).length)
const rings=computed(()=>{
  const n=day.value.tasks.length
  const habits=day.value.values.slice(4).filter(v=>v!=null).length
  const pills=Number(!!day.value.values[1])
  return [
    ['сон',duration(day.value.sleep),day.value.sleep/480,'#75b8ff','body'],
    ['дела',complete.value+'/'+n,complete.value/(n||1),'#ffda70','activity'],
    ['трекеры',habits+'/3',habits/3,'#c49aff','activity'],
    ['таблетки',pills+'/1',pills,'#67dbae','body']
  ] as const
})
function refresh(){
  const now=dateKey(new Date())
  if(selected.value===today.value && !document.querySelector('dialog[open]')) selected.value=now
  today.value=now
}
let timer:number
onMounted(()=>{refresh(); timer=window.setInterval(refresh,30000)})
onUnmounted(()=>clearInterval(timer))
function mark(i:number){
  const m=metrics[i]!
  if(m.max===1) setMetric(i,day.value.values[i]?null:1)
  else popup.value?.open(m.label,i)
}
</script>
<template>
  <header class="datebar">
    <button aria-label="Предыдущий день" @click="selected=shift(selected,-1)"><UiIcon name="left"/></button>
    <b>{{ title }}</b><button class="badge" aria-label="Данные" @click="showData=true">{{ local ? "Данные" : "Демо" }}</button>
    <button aria-label="Следующий день" @click="selected=shift(selected,1)"><UiIcon name="right"/></button>
    <button class="now" @click="selected=today">Сегодня</button>
  </header>
  <template v-if="home">
    <section v-if="!future" class="rings">
      <RouterLink v-for="[label,value,progress,color,target] in rings" :key="label" :to="{name:target}">
        <span :style="{'--tint':color,'--fill':Math.min(100,progress*100)+'%'}"><b>{{ value }}</b></span>{{ label }}
      </RouterLink>
    </section>
    <RouterLink v-if="day.tasks[0]?.main" class="card focus" to="/activity"><small>★  Главное дело дня</small>{{ day.tasks[0]?.name }}</RouterLink>
    <div class="shortcuts">
      <label class="calendar">Календарь  ›<input aria-label="Календарь" type="date" :value="selected" @change="selected=($event.target as HTMLInputElement).value||selected"></label>
      <button v-if="!future" @click="popup?.open('Итоги за 7 дней')">Итоги за 7 дней  ›<br>{{ Number(week[0]?.key.slice(-2)) }}{{ week[0]?.key.slice(5,7)!==selected.slice(5,7)?'.'+week[0]?.key.slice(5,7):'' }}–{{ title.split(', ')[1] }}</button>
    </div>
    <div><h2>Быстрые действия</h2>
      <div class="actions">
        <button @click="popup?.open('Дело')">+ Дело</button>
        <button v-if="!future" class="green" @click="popup?.open('Сон')">+ Сон</button>
        <button v-if="!future" class="gold" @click="popup?.open('Трата')">+ Трата</button>
      </div>
    </div>
    <p v-if="future">Будущий день · Доступно планирование дел</p>
  </template>
  <template v-if="route.name==='activity'">
    <section><div class="line"><h2>План дня · {{ complete }}/{{ day.tasks.length }}</h2><button @click="popup?.open('Дело')">+ Дело</button></div>
      <p v-if="!day.tasks.length">На эту дату дел пока нет</p>
      <div v-for="(task,i) in day.tasks" :key="i" class="line"><div><small v-if="task.main">★ Главное дело дня</small>{{ task.name }}</div>
        <button v-if="!future" :aria-label="task.name" :aria-pressed="task.done" @click="task.done=!task.done"><UiIcon :name="task.done?'check':'plus'"/></button>
      </div>
    </section>
    <RouterLink class="back" to="/discipline">Расчёт дисциплины  ›</RouterLink>
  </template>
  <section v-if="route.name==='body'&&!future" class="line"><h2>Сон · {{ duration(day.sleep) }}</h2><button class="green" @click="popup?.open('Сон')">{{ day.sleep?'Изменить':'+ Сон' }}</button></section>
  <template v-if="route.name==='finance'">
    <section v-if="!future">
      <h2>Траты за день</h2><strong>{{ money(day.expenses.reduce((s,e)=>s+e.amount,0)) }}</strong>
      <div v-for="(expense,i) in day.expenses" :key="i" class="line"><span>{{ expense.title }}</span><b>{{ money(expense.amount) }}</b></div>
      <button class="gold" @click="popup?.open('Трата')">+ Трата</button>
    </section>
  </template>
  <p v-if="future && ['finance','body'].includes(String(route.name))">Записи станут доступны в этот день.</p>
  <template v-if="!future">
    <template v-for="group in [0,1]" :key="group">
      <section v-if="home || route.name===(group?'activity':'body')">
        <template v-for="(m,i) in metrics" :key="m.label">
          <div v-if="(i>=4)===!!group" class="metric" :style="{'--tone':m.color}">
            <div class="line">
              <span class="icon" :class="m.icon"><UiIcon :name="m.icon"/></span>
              <div class="caption">{{ m.label }}<p v-if="!group || m.max>1">{{ i===1?'Утренний приём':day.values[i]!=null?day.values[i]+m.unit:'Нет записи' }}</p></div>
              <button :aria-label="m.label" :aria-pressed="day.values[i]!=null" @click="mark(i)"><UiIcon :name="day.values[i]!=null?'check':'plus'"/></button>
            </div>
            <div class="heat">
              <span v-for="r in week" :key="r.key" :class="{filled:r.day?.values[i]!=null,active:r.key===selected,binary:m.max===1}" :style="m.max>1?{'--intensity':25+65*(r.day?.values[i]??0)/(i===2?Math.max(10,r.day?.values[i]??0):m.max)+'%'}:{}">{{ m.max===1?Number(r.key.slice(-2)):r.day?.values[i]??'–' }}</span>
            </div>
          </div>
        </template>
      </section>
    </template>
  </template>
  <QuickDialog ref="popup"/>
</template>
