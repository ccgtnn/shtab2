<script setup lang="ts">
import { shift } from '../shared/calendar'
import UiIcon from '../shared/ui/UiIcon.vue'
import { selected, title } from './calendar'

const props=withDefaults(defineProps<{
  label?:string
  min?:string
  max:string
  disabled?:boolean
}>(),{label:'Дата просмотра',min:'0001-01-01'})
const emit=defineEmits<{choose:[date:string]}>()

function change(event:Event){
  const input=event.target as HTMLInputElement
  if(!input.value || !input.validity.valid || input.value<props.min || input.value>props.max){
    input.value=selected.value
    return
  }
  emit('choose',input.value)
}
</script>

<template>
  <div class="day-picker">
    <label>{{title}}
      <input type="date" :aria-label="label" :min="min" :max="max"
        :value="selected" :disabled="disabled" @change="change">
    </label>
    <button aria-label="Предыдущий день" :disabled="disabled || selected<=min"
      @click="emit('choose',shift(selected,-1))"><UiIcon name="left"/></button>
    <button aria-label="Следующий день" :disabled="disabled || selected>=max"
      @click="emit('choose',shift(selected,1))"><UiIcon name="right"/></button>
    <button aria-label="Настройки" @click="$router.push('/settings')"><UiIcon name="settings"/></button>
  </div>
</template>

<style scoped>
.day-picker{display:flex;align-items:center;gap:6px}
label{position:relative;display:flex;align-items:center;flex:1;min-height:44px;color:var(--mint);font-size:clamp(12px,3.85vw,15px);font-weight:700;line-height:18px}
label:focus-within{outline:2px solid var(--mint);border-radius:8px}
input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;cursor:pointer}
input{position:absolute;inset:0;width:100%;height:100%;cursor:pointer;opacity:0}
button{background:none;padding:0;color:var(--mint)}
button:last-child{background:var(--panel);color:var(--soft)}
</style>
