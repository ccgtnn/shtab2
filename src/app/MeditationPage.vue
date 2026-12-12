<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import type {Session} from '../modules/meditation'
import UiIcon from '../shared/ui/UiIcon.vue'
import { selected, title, today } from './calendar'
import { shift } from '../shared/calendar'
import {busy,commitMeditation,local,planBaseline,practice} from './history'
import { label } from '../shared/format'
import {practiceDay,practiceWeek,selectedSessions} from './meditation-view'
import BodyTabs from './BodyTabs.vue'
import MeditationStrip from './MeditationStrip.vue'
import MeditationMap from './MeditationMap.vue'
import MeditationEditor from './MeditationEditor.vue'

const history=ref(false),editing=ref<Session|null>(),removed=ref<Session>()
const error=ref(''),pending=ref(false),limit=ref(5)
const past=computed(()=>practice.value.filter(r=>r.date<selected.value&&r.date<=today.value).sort((a,b)=>b.date.localeCompare(a.date)))
watch(local,()=>{removed.value=editing.value=undefined;error.value=''})
watch(selected,()=>{limit.value=5})
function choose(date:string){
  if(date.length===10&&date>='0001-01-30'&&date<=today.value)selected.value=date
}
async function restore(){
  if(!removed.value||pending.value||busy.value)return
  pending.value=true
  error.value=''
  try{
    await commitMeditation({kind:'restore',row:removed.value},planBaseline(),crypto.randomUUID())
    removed.value=undefined
  }catch(e){error.value=e instanceof Error?e.message:'Ошибка восстановления'}
  finally{pending.value=false}
}
</script>
<template>
  <header>
    <div class="line">
      <label class="calendar">{{title}}<input type="date" aria-label="Дата просмотра" :value="selected" min="0001-01-30" :max="today" @change="choose(($event.target as HTMLInputElement).value)"></label>
      <button aria-label="Предыдущий день" :disabled="selected<='0001-01-30'" @click="choose(shift(selected,-1))"><UiIcon name="left"/></button>
      <button aria-label="Следующий день" :disabled="selected>=today" @click="choose(shift(selected,1))"><UiIcon name="right"/></button>
    </div>
    <BodyTabs/>
  </header>
  <button v-if="selected>today" @click="selected=today">Будущий день · Вернуться к сегодняшнему</button>
  <template v-else>
    <div class="line"><h2>Практика</h2>
      <button class="green" aria-label="История медитации" @click="history=true"><UiIcon name="activity"/></button>
      <button class="green" @click="editing=null">+ Записать</button>
    </div>
    <section>
      <div class="facts"><p>{{selected===today?'Сегодня':label(selected)}}</p><p>За 7 дней</p>
        <strong class="practice-total">{{practiceDay?practiceDay+' мин':'—'}}</strong><strong>{{practiceWeek.minutes}} мин</strong>
      </div>
      <div class="line"><p>{{label(shift(selected,-6),{day:'numeric',month:'short'})}} – {{label(selected,{day:'numeric',month:'short'})}}</p><p>Дней практики · {{practiceWeek.days}}</p></div>
      <MeditationStrip/>
    </section>
    <div class="line" v-if="removed">Сессия удалена<button class="green" :disabled="pending||busy" @click="restore">Восстановить</button></div>
    <p role="alert" v-if="error">{{error}}</p>
    <section>
      <h2>Последние сессии</h2>
      <p v-if="!selectedSessions.length">На выбранную дату записей нет</p>
      <button v-for="r in [...selectedSessions,...past.slice(0,limit)]" :key="r.id" class="session" :aria-label="'Изменить · '+r.minutes+' мин'" @click="editing=r">
        <span>{{label(r.date)}}<span v-if="r.note" class="note">{{r.note}}</span></span>
        <b>{{r.minutes}} мин</b><UiIcon name="pencil"/>
      </button>
      <button class="green" v-if="past.length>limit" @click="limit+=10">Показать ещё</button>
    </section>
    <MeditationEditor v-if="editing!==undefined" :initial="editing??undefined" @close="editing=undefined" @removed="removed=$event;error=''"/>
    <MeditationMap v-if="history" @close="history=false"/>
  </template>
</template>
<style scoped>
header{padding-top:12px}.calendar{background:none;color:var(--mint);padding:0;font-size:16px;margin-right:auto}
header button{color:var(--soft);background:var(--panel)}
.line h2{margin-right:auto}.facts{display:grid;grid-template-columns:1fr 1fr}
strong{font-size:clamp(19px,6vw,25px)}
.practice-total,b{color:var(--mint)}
.session{display:flex;align-items:center;gap:9px;width:100%;background:none;border-radius:0;color:white;text-align:left;padding:10px 0;font-weight:400}
.session+.session{border-top:1px solid var(--edge)}.session>span{flex:1;min-width:0;overflow-wrap:anywhere}
.session svg,.note{color:var(--soft)}.note{display:block;font-size:13px}
</style>
