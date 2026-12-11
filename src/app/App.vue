<script setup lang="ts">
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
    <footer><InstallStatus/>Демо V1.1 · Изменения до перезагрузки</footer>
  </main>
  <nav aria-label="Разделы">
    <RouterLink v-for="[key,title] in tabs" :key="key" :to="{name:key}" :class="key">
      <UiIcon :name="key"/>{{ title }}
    </RouterLink>
  </nav>
</template>
