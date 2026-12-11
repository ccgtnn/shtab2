<script setup lang="ts">
import { computed, ref } from 'vue'
import { disciplineDay } from '../modules/discipline'

const done = ref(3)
const harmful = ref(0)
const score = computed(() => disciplineDay({
  previous: 80, planned: 5, done: done.value, harmful: harmful.value, closed: true
}))
</script>

<template>
  <main>
    <header>Штаб 2 <span>V0 · Демо</span></header>
    <h1>Дисциплина</h1>
    <section>
      <div>Итог дня <span>Вчера 80</span></div>
      <strong aria-live="polite">{{ score }} <small>/ 100</small></strong>
      <div class="track"><i :style="{width: score + '%'}" /></div>
      <p>Изменение за день <b :class="{up: score>=80}">{{ score>80 ? '+' : '' }}{{ score-80 }}</b></p>
    </section>
    <section>
      <label>Выполнено привычек <span>{{ done }} из 5</span>
        <input v-model.number="done" type="range" min="0" max="5">
      </label>
      <label>Вредные действия <span>{{ harmful }}</span>
        <input v-model.number="harmful" type="range" min="0" max="5">
      </label>
      <button @click="done=3; harmful=0">Сбросить пример</button>
    </section>
    <footer>Проверка расчёта за завершённый день. Данные не сохраняются.</footer>
  </main>
</template>

<style scoped>
main{max-width:440px;margin:auto;padding:32px 20px;color:#f4f5fa;font:500 16px/1.45 system-ui}
header,p,section>div{display:flex;justify-content:space-between;align-items:center}
header{font-weight:700}h1{font-size:28px;margin:28px 0 16px}
section{background:#191d27;border:1px solid #303647;border-radius:20px;padding:19px;margin-bottom:14px}
strong{display:block;font-size:46px;margin:8px 0}small{font-size:20px;color:#acb5c9}
span{float:right;color:#c6b8ff;font-size:14px}
.track{border-radius:8px;background:#303647;overflow:hidden}i{height:9px;background:#b39bff;border-radius:8px}
p,footer{font-size:14px;color:#b9bfd1;margin-bottom:0}b{color:#ff9faa}.up{color:#85e1c9}
input{display:block;accent-color:#c6b8ff;height:44px;width:100%;margin:3px 0 14px}
button{font:inherit;font-size:14px;color:#d1c5ff;border:0;background:#302845;width:100%;min-height:46px;border-radius:13px}
</style>
