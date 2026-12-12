<script setup lang="ts">
import {lazy,routeFailed} from './chunks'
import {computed,onMounted,onUnmounted} from 'vue'
import {useRoute} from 'vue-router'
import { refreshToday } from './calendar'
import LoadFailure from './LoadFailure.vue'
const BackupPanel=lazy(()=>import('./BackupPanel.vue'))
import {lastExport,local,status,failed,showData} from './history'
import InstallStatus from './InstallStatus.vue'
import UiIcon from '../shared/ui/UiIcon.vue'
const route=useRoute()
const section=computed(()=>route.path.split('/')[1] || 'today')
const tabs = [
  ['today','Сегодня'],['activity','Активность'],['body','Тело'],['finance','Финансы']
] as const
let timer:number
onMounted(()=>{refreshToday();timer=window.setInterval(refreshToday,30000)})
onUnmounted(()=>clearInterval(timer))
</script>
<template>
  <main :class="{'habits-main':section==='activity'}">
    <LoadFailure v-if="routeFailed"/>
    <RouterView :key="$route.meta.habitEditor || $route.meta.strength ? $route.path : undefined"/>
    <footer v-show="!$route.meta.habitEditor && !$route.meta.session && $route.name!=='habit-stats'"><button @click="showData=true">Данные и копии</button><p v-if="local && Date.now()-lastExport>604800000">Пора сохранить копию</p><InstallStatus/>{{local ? (status || "Локальные данные") : "Демо · Изменения до перезагрузки"}}</footer>
    <BackupPanel v-if="showData"/>
    <p v-if="failed" role="alert">{{status}}</p>
  </main>
  <nav v-if="!$route.meta.habitEditor" aria-label="Разделы" :class="{'habits-nav':section==='activity'}">
    <RouterLink v-for="[key,title] in tabs" :key="key" :to="{name:key}" custom v-slot="{href,navigate}">
      <a :href="href" :class="key" @click="navigate"
        :aria-current="key===section ? 'page' : undefined">
        <UiIcon :name="key"/>{{ title }}
      </a>
    </RouterLink>
  </nav>
</template>
