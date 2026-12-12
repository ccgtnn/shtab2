<script setup lang="ts">
import {lazy,routeFailed} from './chunks'
import {onMounted,onUnmounted} from 'vue'
import { refreshToday } from './calendar'
import LoadFailure from './LoadFailure.vue'
const BackupPanel=lazy(()=>import('./BackupPanel.vue'))
import {lastExport,local,status,failed,showData} from './history'
import InstallStatus from './InstallStatus.vue'
import UiIcon from '../shared/ui/UiIcon.vue'
const tabs = [
  ['today','Сегодня'],['activity','Активность'],['body','Тело'],['finance','Финансы']
] as const
let timer:number
onMounted(()=>{refreshToday();timer=window.setInterval(refreshToday,30000)})
onUnmounted(()=>clearInterval(timer))
</script>
<template>
  <main :class="{'habits-main':$route.name==='activity' || $route.name==='goals' || $route.name==='habits' || $route.name==='habit-stats' || $route.meta.habitEditor}">
    <LoadFailure v-if="routeFailed"/>
    <RouterView :key="$route.meta.habitEditor || $route.meta.strength ? $route.path : undefined"/>
    <footer v-show="!$route.meta.habitEditor && !$route.meta.session && $route.name!=='habit-stats'"><button @click="showData=true">Данные и копии</button><p v-if="local && Date.now()-lastExport>604800000">Пора сохранить копию</p><InstallStatus/>{{local ? (status || "Локальные данные") : "Демо · Изменения до перезагрузки"}}</footer>
    <BackupPanel v-if="showData"/>
    <p v-if="failed" role="alert">{{status}}</p>
  </main>
  <nav v-if="!$route.meta.habitEditor" aria-label="Разделы" :class="{'habits-nav':$route.name==='activity' || $route.name==='goals' || $route.name==='habits' || $route.name==='habit-stats'}">
    <RouterLink v-for="[key,title] in tabs" :key="key" :to="{name:key}" custom v-slot="{href,navigate,isExactActive}">
      <a :href="href" :class="key" @click="navigate"
        :aria-current="isExactActive || (key==='body' && ($route.meta.strength||$route.name==='ocd'||$route.name==='meditation'||$route.name==='medicine'||$route.name==='workouts'||$route.name==='weight'||$route.name==='sleep'||$route.name==='wellbeing')) || (key==='activity' && ($route.name==='goals' || $route.name==='habits' || $route.name==='habit-stats' || $route.name==='habit-discipline')) ? 'page' : undefined">
        <UiIcon :name="key"/>{{ title }}
      </a>
    </RouterLink>
  </nav>
</template>
