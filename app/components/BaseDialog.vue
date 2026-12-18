<script setup lang="ts">
// 抽屜與彈窗共用的原生 dialog：焦點鎖定、Esc 關閉、關閉後焦點回到原本的位置都交給瀏覽器
const props = withDefaults(
  defineProps<{
    open: boolean
    /** 給螢幕報讀器的名稱 */
    label: string
    variant?: 'drawer' | 'modal'
    /** 內容比較多的彈窗（例如設定權限）用寬版 */
    wide?: boolean
    /** 點背景是否關閉；表單彈窗關掉會遺失輸入，所以預設只有抽屜會關 */
    dismissible?: boolean
  }>(),
  { variant: 'drawer', dismissible: undefined },
)
const emit = defineEmits<{ close: [] }>()

const dialog = ref<HTMLDialogElement>()

function sync(open: boolean) {
  const el = dialog.value
  if (!el) return
  if (open && !el.open) el.showModal()
  else if (!open && el.open) el.close()
}

watch(() => props.open, sync, { flush: 'post' })
onMounted(() => sync(props.open))

function onNativeClose() {
  if (props.open) emit('close')
}

function onBackdropClick(event: MouseEvent) {
  const dismissible = props.dismissible ?? props.variant === 'drawer'
  if (dismissible && event.target === dialog.value) emit('close')
}
</script>

<template>
  <dialog
    ref="dialog"
    :class="[variant, { 'modal--wide': wide }]"
    :aria-label="label"
    @close="onNativeClose"
    @click="onBackdropClick"
  >
    <div class="dialog__panel" tabindex="-1" autofocus>
      <slot />
    </div>
  </dialog>
</template>
