<script setup lang="ts">
import BackupPanel from './BackupPanel.vue'
import {lastExport,local,status,failed,showData} from './history'
import InstallStatus from './InstallStatus.vue'
import UiIcon from '../shared/ui/UiIcon.vue'
const tabs = [
  ['today','Сегодня'],['activity','Активность'],['body','Тело'],['finance','Финансы']
] as const
</script>
<template>
  <main>
    <RouterLink v-if="$route.name==='discipline'" class="back" to="/activity">‹ Активность</RouterLink>
    <RouterView/>
    <footer><button @click="showData=true">Данные и копии</button><p v-if="local && Date.now()-lastExport>604800000">Пора сохранить копию</p><InstallStatus/>{{local ? (status || "Локальные данные") : "Демо · Изменения до перезагрузки"}}</footer>
    <BackupPanel v-if="showData"/>
    <p v-if="failed" role="alert">{{status}}</p>
  </main>
  <nav aria-label="Разделы">
    <RouterLink v-for="[key,title] in tabs" :key="key" :to="{name:key}" :class="key">
      <UiIcon :name="key"/>{{ title }}
    </RouterLink>
  </nav>
</template>
