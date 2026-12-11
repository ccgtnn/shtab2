<script setup lang="ts">
import {onMounted,onUnmounted} from 'vue'
import {dateKey,selected,today} from './demo'
import BackupPanel from './BackupPanel.vue'
import {lastExport,local,status,failed,showData} from './history'
import InstallStatus from './InstallStatus.vue'
import UiIcon from '../shared/ui/UiIcon.vue'
const tabs = [
  ['today','Сегодня'],['activity','Активность'],['body','Тело'],['finance','Финансы']
] as const
function refreshDate(){
  const date=dateKey(new Date())
  if(selected.value===today.value && !document.querySelector('dialog[open]')) selected.value=date
  today.value=date
}
let timer:number
onMounted(()=>{refreshDate();timer=window.setInterval(refreshDate,30000)})
onUnmounted(()=>clearInterval(timer))
</script>
<template>
  <main :class="{'habits-main':$route.name==='habits'}">
    <RouterLink v-if="$route.name==='discipline'" class="back" to="/activity">‹ Активность</RouterLink>
    <RouterView/>
    <footer><button @click="showData=true">Данные и копии</button><p v-if="local && Date.now()-lastExport>604800000">Пора сохранить копию</p><InstallStatus/>{{local ? (status || "Локальные данные") : "Демо · Изменения до перезагрузки"}}</footer>
    <BackupPanel v-if="showData"/>
    <p v-if="failed" role="alert">{{status}}</p>
  </main>
  <nav aria-label="Разделы" :class="{'habits-nav':$route.name==='habits'}">
    <RouterLink v-for="[key,title] in tabs" :key="key" :to="{name:key}" custom v-slot="{href,navigate,isExactActive}">
      <a :href="href" :class="key" @click="navigate"
        :aria-current="isExactActive || (key==='activity' && ($route.name==='habits' || $route.name==='habit-discipline')) ? 'page' : undefined">
        <UiIcon :name="key"/>{{ title }}
      </a>
    </RouterLink>
  </nav>
</template>
