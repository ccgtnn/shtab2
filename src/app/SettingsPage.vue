<script setup lang="ts">
import {ref} from 'vue'
import {local,showData,lastExport} from './history'
import {today} from './calendar'
import SettingsBack from './SettingsBack.vue'
import SleepEditor from './SleepEditor.vue'
const sleep=ref<InstanceType<typeof SleepEditor>>()
</script>
<template>
  <div class="settings">
    <SettingsBack fallback="/">Назад</SettingsBack>
    <h1>Настройки</h1>
    <p>Управление Штабом</p>
    <RouterLink class="manage" to="/settings/records">Управление записями{{local?'':' · демо'}}  ›</RouterLink>
    <section>
      <h2>Учёт</h2>
      <RouterLink to="/settings/records/habits">Трекеры<span>Отметки и расписания привычек</span></RouterLink>
      <button @click="sleep?.open(today,true)">Цели сна<span>Отбой и подъём</span></button>
    </section>
    <section>
      <h2>Данные</h2>
      <button aria-label="Данные и копии" @click="showData=true">Данные и копии<span>Импорт истории и экспорт JSON</span></button>
      <RouterLink to="/settings/app">Локальное хранение<span>{{local?'Данные на устройстве':'Демо · изменения до перезагрузки'}}</span></RouterLink>
      <p v-if="local && Date.now()-lastExport>604800000 && !showData">Пора сохранить копию</p>
    </section>
    <section>
      <h2>Приложение</h2>
      <RouterLink to="/settings/app">Обновление<span>Проверить версию приложения</span></RouterLink>
    </section>
    <SleepEditor ref="sleep"/>
  </div>
</template>
<style scoped>
.settings{padding-top:env(safe-area-inset-top,0px)}
.settings :deep(.settings-back){text-align:left;padding:0;background:none}
h1{font:700 37px/46px Inter;margin:1px 0 4px;letter-spacing:-1px}
p{color:#adb5c7;font:400 13px/16px Inter;margin:0}
.manage{display:grid;place-items:center;background:#29243e;border-radius:12px;color:#c6b8ff;font:600 13px/16px Inter;min-height:44px;margin-top:9px}
section{margin-top:9px;padding:16px 16px 8px}
h2{margin:0;line-height:22px}
section :is(a,button){display:grid;align-content:center;position:relative;text-align:left;padding:6px 14px 6px 0;gap:4px;width:100%;min-height:54px;color:inherit;font:600 14px/18px Inter;background:none;border-radius:0}
section :is(a,button)::after{content:'›';position:absolute;right:0;top:18px;color:#adb5c7}
section span{font:400 12px/15px Inter;color:#adb5c7}
section :is(a,button)+:is(a,button){border-top:1px solid var(--edge)}
</style>
