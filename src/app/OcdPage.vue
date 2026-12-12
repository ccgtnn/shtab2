<script setup lang="ts">
import {ref} from 'vue'
import { selected, title, today } from './calendar'
import UiIcon from '../shared/ui/UiIcon.vue'
import BodyTabs from './BodyTabs.vue'
import OcdEditor from './OcdEditor.vue'
import OcdMap from './OcdMap.vue'
const history=ref(false)
</script>
<template>
  <header class="ocd-page"><b>{{title}}</b><BodyTabs/></header>
  <button v-if="selected>today" @click="selected=today">Будущий день · Вернуться к сегодняшнему</button>
  <template v-else>
    <div class="line"><h2>Отметка за день</h2><button class="green" aria-label="История ОКР" @click="history=true"><UiIcon name="activity"/></button></div>
    <OcdEditor/>
    <OcdMap v-if="history" @close="history=false"/>
  </template>
</template>
<style scoped>
header{padding-top:16px}header b{display:flex;align-items:center;height:44px;color:var(--mint);font-size:16px}
h2{font-size:20px}
</style>
