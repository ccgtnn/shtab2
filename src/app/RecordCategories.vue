<script setup lang="ts">
import {activity,body} from './record-types'
import {local} from './history'
import SettingsBack from './SettingsBack.vue'
</script>
<template>
  <div class="records">
    <SettingsBack fallback="/settings">Настройки<template #mode><span>{{local?'Локально':'Демо'}}</span></template></SettingsBack>
    <h1>Управление записями</h1>
    <p>{{local?'Изменения сохраняются на этом устройстве.':'Здесь можно проверить создание, правку и удаление на примерах. Основные записи не изменятся.'}}</p>
    <section v-for="(group,i) in [activity,body]" :key="i">
      <h2>{{i?'Тело':'Активность и таймеры'}}</h2>
      <RouterLink v-for="(name,key) in group" :key="key" class="category" :to="'/settings/records/'+key">{{name}}  ›</RouterLink>
    </section>
  </div>
</template>
<style scoped>
.records,section{display:grid;gap:12px;padding-top:calc(20px + env(safe-area-inset-top,0px))}
h1,h2,p{margin:0}
h1{font:700 25px/30px Inter}
p{font:400 14px/19px Inter;color:#adb5c7}
span{font:600 11px/13px Inter;text-transform:uppercase;color:#adb5c7}
section{padding:16px;border-radius:20px;gap:6px}
h2{font:600 17px/21px Inter;color:#c6b8ff}
section:last-child h2{color:#85dfca}
.category{background:#202532;border-radius:12px;display:grid;place-items:center;min-height:44px;font:600 13px/16px Inter}
</style>
