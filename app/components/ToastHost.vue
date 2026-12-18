<script setup lang="ts">
const { toasts } = useToast()
const host = ref<HTMLElement>()

// 抽屜與彈窗在瀏覽器的 top layer，一般的 z-index 蓋不過去；
// 每次有新訊息就重新進一次 top layer，讓提示永遠在最上面
watch(
  () => toasts.value.at(-1)?.id,
  (id) => {
    const el = host.value
    if (!el?.showPopover || id === undefined) return
    if (el.matches(':popover-open')) el.hidePopover()
    el.showPopover()
  },
  { flush: 'post' },
)
</script>

<template>
  <div ref="host" class="toasts" popover="manual" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="toast in toasts" :key="toast.id" class="toast" :class="`toast--${toast.tone}`">
        <SvgIcon :name="toast.tone === 'error' ? 'alert' : 'check'" />
        <span>{{ toast.message }}</span>
      </div>
    </TransitionGroup>
  </div>
</template>
