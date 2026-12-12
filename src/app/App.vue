<script setup lang="ts">
import {lazy,routeFailed} from './chunks'
import {ref,computed,onMounted,onUnmounted} from 'vue'
import {useRoute} from 'vue-router'
import { refreshToday } from './calendar'
import LoadFailure from './LoadFailure.vue'
const BackupPanel=lazy(()=>import('./BackupPanel.vue'))
import {lastExport,local,status,failed,showData} from './history'
import InstallStatus from './InstallStatus.vue'
import UiIcon from '../shared/ui/UiIcon.vue'
const route=useRoute()
const section=computed(()=>route.path.split('/')[1] || 'today')
const installation=ref<InstanceType<typeof InstallStatus>>()
const settings=computed(()=>route.path.startsWith('/settings'))
const storageLabel=computed(()=>local.value?(status.value||'Локальные данные'):'Демо · Изменения до перезагрузки')
const tabs = [
  ['today','Сегодня'],['activity','Активность'],['body','Тело'],['finance','Финансы']
] as const
let timer:number
onMounted(()=>{refreshToday();timer=window.setInterval(refreshToday,30000)})
onUnmounted(()=>clearInterval(timer))
</script>
<template>
  <main>
    <LoadFailure v-if="routeFailed"/>
    <RouterView :key="$route.meta.habitEditor || $route.meta.strength ? $route.path : undefined"/>
    <InstallStatus ref="installation" :active="route.name==='application'"/>
    <p v-if="!local && !settings && route.name!=='today'" class="demo-note">Демо · Изменения до перезагрузки</p>
    <span v-if="local && !settings && !failed && route.name!=='today'" class="announcement" role="status">{{status}}</span>
    <BackupPanel v-if="showData">
      <p v-if="!failed">{{storageLabel}}</p>
      <p v-if="local && Date.now()-lastExport>604800000">Пора сохранить копию</p>
      <p>{{installation?.connection}}</p>
    </BackupPanel>
    <p v-if="failed" role="alert">{{status}}</p>
  </main>
  <nav v-if="!$route.meta.habitEditor && !route.meta.records" aria-label="Разделы">
    <RouterLink v-for="[key,title] in tabs" :key="key" :to="{name:key}" custom v-slot="{href,navigate}">
      <a :href="href" :class="key" @click="navigate"
        :aria-current="key===(settings?'today':section) ? 'page' : undefined">
        <UiIcon :name="key"/>{{ title }}
      </a>
    </RouterLink>
  </nav>
</template>

<style scoped>
.demo-note{text-align:center}
.announcement{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
</style>
