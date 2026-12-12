<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { goalProgress, goalState, type GoalAction } from '../modules/goals'
import UiIcon from '../shared/ui/UiIcon.vue'
import ActivityTabs from './ActivityTabs.vue'
import GoalEditor from './GoalEditor.vue'
import GoalSummary from './GoalSummary.vue'
import { today } from './calendar'
import { activeTasks, busy, commitGoal, goals, habitsForDisplay, local, showData } from './history'

const route=useRoute()
const router=useRouter()
const editor=ref<InstanceType<typeof GoalEditor>>()
const editing=ref(false)
const error=ref('')
const goal=computed(()=>goals.value.find(g=>g.id===route.params.id))
const archived=computed(()=>!!goal.value?.archivedOn)
const completed=computed(()=>!!goal.value?.completedOn)
const groups=computed(()=>[
  {label:'Активные',items:goals.value.filter(g=>!g.archivedOn && !g.completedOn)},
  {label:'Завершённые',items:goals.value.filter(g=>!g.archivedOn && g.completedOn)},
  {label:'Архив',items:goals.value.filter(g=>g.archivedOn)},
])
const links=computed(()=>[
  {target:'tasks',label:'Дела',items:activeTasks.value.tasks.map(t=>({id:t.id,title:t.title,archived:t.archived}))},
  {target:'habits',label:'Привычки',items:habitsForDisplay.value.habits.map(h=>({id:h.id,title:h.name,archived:!!h.archivedOn && h.archivedOn<=today.value}))},
] as const)
watch([goal,local],([next],[previous])=>{
  if(next?.id!==previous?.id || next?.archivedOn!==previous?.archivedOn) {
    editing.value=false
    error.value=''
  }
})
async function run(action:GoalAction){
  error.value=''
  try { await commitGoal(action) }
  catch(e) { error.value=e instanceof Error?e.message:'Не удалось сохранить.' }
}
</script>

<template>
  <div class="goals">
    <header>
      <div class="bar">
        <RouterLink v-if="route.params.id" class="back" to="/activity/goals">‹  К целям</RouterLink>
        <h1 v-else>Цели</h1>
        <button v-if="goal && !archived" role="switch" :aria-checked="editing" @click="editing=!editing">Правка <span/></button>
        <button v-if="!route.params.id" class="primary" aria-label="Добавить цель" @click="editor?.open('goal')"><UiIcon name="plus"/></button>
        <button aria-label="Настройки" @click="showData=true"><UiIcon name="settings"/></button>
      </div>
      <ActivityTabs/>
      <p v-if="error" role="alert">{{ error }}</p>
    </header>
    <template v-if="!route.params.id">
      <section v-if="!groups[0]?.items.length">Активных целей пока нет</section>
      <template v-for="(group,index) in groups" :key="group.label">
        <details v-if="index && group.items.length">
          <summary>{{ group.label }} ({{ group.items.length }})</summary>
          <RouterLink v-for="item in group.items" :key="item.id" :to="'/activity/goals/'+item.id">
            <GoalSummary :goal="item"/>
          </RouterLink>
        </details>
        <template v-else-if="!index">
          <RouterLink v-for="item in group.items" :key="item.id" :to="'/activity/goals/'+item.id">
            <GoalSummary :goal="item"/>
          </RouterLink>
        </template>
      </template>
    </template>
    <template v-else-if="goal">
      <GoalSummary :goal="goal" detail/>
      <button v-if="archived" :disabled="busy" @click="run({kind:'restore',id:goal.id})">Восстановить цель</button>
      <template v-else>
        <button v-if="editing || goalState(goal,today)==='overdue'" @click="editor?.open('goal',goal)">
          {{ editing?'Изменить цель':'Перенести срок' }}
        </button>
        <button v-if="completed" :disabled="busy" @click="run({kind:'reopen',id:goal.id})">Открыть заново</button>
        <button v-else-if="editing || goalProgress(goal).percent===100 || goalState(goal,today)==='overdue'"
          class="primary" @click="editor?.open('finish',goal)">Завершить цель</button>
        <button v-if="editing || goalState(goal,today)==='overdue'" @click="editor?.open('archive',goal)">В архив</button>
      </template>
      <section>
        <div class="bar">
          <h2>Этапы</h2>
          <button v-if="!archived && !completed" aria-label="Добавить этап" @click="editor?.open('stage',goal)"><UiIcon name="plus"/></button>
        </div>
        <div v-for="(stage,i) in goal.stages" :key="stage.id" class="stage">
          <div class="bar">
            <div class="copy">{{ stage.title }}<small>Вес {{ stage.weight }}</small></div>
            <button v-if="editing && !completed" :aria-label="'Изменить '+stage.title" @click="editor?.open('stage',goal,stage)"><UiIcon name="pencil"/></button>
            <button v-else :aria-label="stage.title" :aria-pressed="!!stage.completedOn" :disabled="archived || completed || busy"
              @click="run({kind:'mark',id:goal.id,stage:stage.id,done:!stage.completedOn})">
              <UiIcon v-if="stage.completedOn" name="check"/><span v-else class="circle"/>
            </button>
          </div>
          <div v-if="editing && !completed" class="bar actions">
            <button :aria-label="'Выше '+stage.title" :disabled="busy || !i" @click="run({kind:'move',id:goal.id,stage:stage.id,by:-1})">↑</button>
            <button :aria-label="'Ниже '+stage.title" :disabled="busy || i===goal.stages.length-1" @click="run({kind:'move',id:goal.id,stage:stage.id,by:1})">↓</button>
            <button @click="editor?.open('remove',goal,stage)">Удалить</button>
          </div>
        </div>
      </section>
      <details class="links">
        <summary>Дела и привычки ({{ goal.tasks.length+goal.habits.length }})</summary>
        <p>На прогресс влияют только веса выполненных этапов.</p>
        <template v-for="group in links" :key="group.target">
          <h2>{{ group.label }}</h2>
          <p v-if="!goal[group.target].length && !editing">Нет связей</p>
          <p v-if="editing && !group.items.length">Нет доступных записей</p>
          <template v-for="item in group.items" :key="item.id">
            <label v-if="goal[group.target].includes(item.id) || (editing && !item.archived)">
              <input v-if="editing" type="checkbox" :checked="goal[group.target].includes(item.id)" :disabled="busy"
                @change="run({kind:'link',id:goal.id,target:group.target,object:item.id,linked:($event.target as HTMLInputElement).checked})">
              {{ item.title }}{{ item.archived?' · В архиве':'' }}
            </label>
          </template>
        </template>
        <button v-if="!editing && !archived" @click="editing=true">Изменить связи</button>
      </details>
    </template>
    <section v-else>Цель недоступна</section>
    <GoalEditor ref="editor" @created="id=>router.push('/activity/goals/'+id)"/>
  </div>
</template>

<style scoped>
.goals{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;font-family:Inter,system-ui,sans-serif;--purple:#c5b7ff}
header{position:sticky;top:0;z-index:2;display:grid;gap:10px;padding:calc(16px + env(safe-area-inset-top,0px)) 0 3px;background:#101219}
h1,h2,.back,.copy{margin:0 auto 0 0}
h1{font-size:24px}h2{font-size:16px}
.bar{display:flex;align-items:center;gap:6px}
.bar button{padding:0 10px;border-radius:11px;flex-shrink:0}
.bar button:not(.primary){background:#202532}
button[role=switch]{display:flex;gap:6px;align-items:center;font-size:12px;color:inherit}
[role=switch] span{width:32px;height:18px;padding:3px;border-radius:9px;background:#373c4b}
[role=switch] span:before{content:'';display:block;width:12px;height:12px;border-radius:50%;background:#aeb6c9}
[aria-checked=true] span{background:var(--purple)}
[aria-checked=true] span:before{transform:translateX(14px);background:#29233e}
.stage{border-top:1px solid var(--edge);padding-top:9px;margin-top:9px}
.copy{font-size:14px;font-weight:600}
small,p{font-size:12px;color:#aeb6c9;font-weight:400;display:block;margin:5px 0}
.circle{display:block;border:2px solid var(--purple);width:20px;height:20px;border-radius:50%}
.stage button[aria-pressed=true]{color:var(--mint);background:#28443f}
.actions{justify-content:flex-end;margin-top:5px}
.actions button:last-child,[role=alert]{color:#ffadbc}
details a{display:block;margin-top:10px}
summary{cursor:pointer;font-weight:600;font-size:14px;padding:13px 0;color:var(--purple)}
.links{padding:0 16px;border-radius:18px;background:var(--panel);border:1px solid var(--edge)}
.links[open]{padding-bottom:15px}
.links h2,.links button{margin-top:14px}
label{display:flex;align-items:center;min-height:44px;gap:10px;font-size:14px}
input{width:19px;height:19px;flex:none;accent-color:var(--purple)}
</style>
