<script setup lang="ts">
import {local,status,lastExport} from './history'
import SettingsBack from './SettingsBack.vue'
</script>
<template>
  <div>
    <SettingsBack fallback="/settings">Настройки</SettingsBack>
    <h1>Приложение</h1>
    <section>
      <h2>Локальное хранение</h2>
      <b>{{local?'Локальные данные':'Демо · Изменения до перезагрузки'}}</b>
      <p v-if="local">{{status}} · {{lastExport?'Последний экспорт '+new Date(lastExport).toLocaleDateString('ru-RU'):'Создайте первую копию'}}</p>
      <p>Очистка данных браузера удалит историю. Другие приложения на этом же домене могут получить доступ к записям.</p>
    </section>
  </div>
</template>
<style scoped>h1{font-size:25px;margin:12px 0}div{padding-top:var(--header-top)}</style>
