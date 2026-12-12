<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {activity,categories,type Category,type RecordRow} from './record-types'
import {localDate} from '../shared/daily'
import {selected,today} from './calendar'
import {local} from './history'
import SettingsBack from './SettingsBack.vue'
import UiIcon from '../shared/ui/UiIcon.vue'
import {lazy} from './chunks'
const ActivityRecords=lazy(()=>import('./ActivityRecords.vue'))
const BodyRecords=lazy(()=>import('./BodyRecords.vue'))
const route=useRoute(),router=useRouter()
const category=computed(()=>route.params.category as Category)
const dated=computed(()=>['sleep','weight','wellbeing','workouts','meditation','ocd'].includes(category.value))
const start=ref(localDate.safeParse(route.query.from).data??'')
const end=ref(localDate.safeParse(route.query.to).data??'')
const initial=selected.value>today.value?today.value:selected.value
const day=ref(localDate.safeParse(route.query.day).data??initial)
const dateForNew=computed(()=>dated.value && end.value && end.value<=today.value && localDate.safeParse(end.value).success ? end.value : day.value)
const requested=Number(route.query.page)
const page=ref(Number.isSafeInteger(requested) && requested>0 ? requested : 1)
watch([start,end,day],()=>{page.value=1})
watch([start,end,day,page],()=>void router.replace({query:{from:start.value||undefined,to:end.value||undefined,day:day.value,page:page.value}}))
function filtered(rows:RecordRow[]){
  return dated.value?rows.filter(r=>r.date && r.date>=start.value && (!end.value||r.date<=end.value)):rows
}
const size=20
function batch(rows:RecordRow[]){
  return filtered(rows).slice((page.value-1)*size,page.value*size)
}
</script>
<template>
  <div class="record-list">
    <SettingsBack fallback="/settings/records">Все записи<template #mode><span>{{local?'Локально':'Демо'}}</span></template></SettingsBack>
    <p v-if="!Object.hasOwn(categories,category)">Раздел не найден</p>
    <component v-else :is="Object.hasOwn(activity,category)?ActivityRecords:BodyRecords" :key="category"
      :category="category" :day="dateForNew" v-slot="{rows,add}">
      <div class="line"><h1>{{categories[category]}}</h1>
        <button v-if="add" class="primary" aria-label="Добавить запись" @click="add()">+</button>
      </div>
      <label v-if="category==='tasks'">День плана<input type="date" :value="day" required min="0001-01-01" max="9999-12-31"
        @change="day=localDate.safeParse(($event.target as HTMLInputElement).value).data??initial"></label>
      <details v-if="dated" :open="!!start||!!end">
        <summary>Период</summary>
        <label>С<input v-model="start" type="date" :max="end||today"></label>
        <label>По<input v-model="end" type="date" :min="start" :max="today"></label>
        <button @click="start=end=''">Все даты</button>
      </details>
      <p v-if="!batch(rows).length">Нет записей</p>
      <article v-for="row in batch(rows)" :key="row.key">
        <div class="line"><div>{{row.title}}<p>{{row.detail}}</p></div>
          <button v-if="row.edit" :aria-label="'Изменить · '+row.title" @click="row.edit()"><UiIcon name="pencil"/></button>
        </div>
        <button v-for="action in row.extra" :key="action.label" @click="action.run()">{{action.label}}</button>
      </article>
      <div class="line" v-if="page>1 || filtered(rows).length>size">
        <button :disabled="page<=1" @click="page--">Назад</button>
        <button :disabled="page*size>=filtered(rows).length" @click="page++">Дальше</button>
      </div>
      <p v-if="!local">Примеры для проверки. Изменения видны только в демо.</p>
    </component>
  </div>
</template>
<style scoped>
.record-list{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding-top:calc(20px + env(safe-area-inset-top,0px))}
span{font:600 11px/13px Inter;text-transform:uppercase;color:#adb5c7}
h1{font:700 25px/30px Inter;margin:0}
.line{min-height:44px}.record-list>.line{margin-top:0}
.primary{font:600 23px/28px Inter;background:#c6b8ff}
article{background:var(--panel);border:1px solid var(--edge);border-radius:18px;padding:16px;font:600 16px/21px Inter}
article .line button{background:#29243e;padding:0}
article>button{margin:6px 6px 0 0}
p{margin:0;color:#adb5c7;font:400 13px/18px Inter}
article p{color:#c6b8ff;margin-top:5px;font:600 13px/16px Inter}
label{display:flex;align-items:center;justify-content:space-between}
input,summary{min-height:44px;font:600 14px/44px Inter;color:var(--purple);background:#202532;border:0;border-radius:12px;padding:0 12px}
</style>
