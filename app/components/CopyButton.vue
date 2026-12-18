<script setup lang="ts">
const props = defineProps<{ text: string; label: string }>()

const copied = ref(false)
const toast = useToast()
let timer: ReturnType<typeof setTimeout> | undefined

async function copy() {
  try {
    await navigator.clipboard.writeText(props.text)
    copied.value = true
    clearTimeout(timer)
    timer = setTimeout(() => (copied.value = false), 1600)
  } catch {
    toast.show('複製失敗，請手動選取文字', 'error')
  }
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <button type="button" class="icon-btn" :aria-label="copied ? '已複製' : label" :title="label" @click="copy">
    <SvgIcon :name="copied ? 'check' : 'copy'" />
  </button>
</template>
