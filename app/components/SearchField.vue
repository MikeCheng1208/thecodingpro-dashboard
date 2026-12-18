<script setup lang="ts">
const model = defineModel<string>({ required: true })
defineProps<{ label: string }>()

const input = ref<HTMLInputElement>()

function clear() {
  model.value = ''
  input.value?.focus()
}

// 按 / 直接跳到搜尋框；正在打字或有抽屜、彈窗開著時不攔截
function onKeydown(event: KeyboardEvent) {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [contenteditable], dialog')) return
  event.preventDefault()
  input.value?.focus()
  input.value?.select()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="search" role="search">
    <SvgIcon name="search" class="search__icon" />
    <input
      ref="input"
      v-model="model"
      class="input"
      type="search"
      :placeholder="label"
      :aria-label="label"
      aria-keyshortcuts="/"
      autocomplete="off"
      spellcheck="false"
      enterkeyhint="search"
    >
    <div class="search__end">
      <button v-if="model" type="button" class="icon-btn" aria-label="清除搜尋" @click="clear">
        <SvgIcon name="close" />
      </button>
      <kbd v-else class="kbd" aria-hidden="true">/</kbd>
    </div>
  </div>
</template>
