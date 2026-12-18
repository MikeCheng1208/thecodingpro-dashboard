<script setup lang="ts">
// 圓形是人，方形是課程；顏色由 id 決定
const props = defineProps<{ name: string; seed: number; square?: boolean; size?: 'sm' | 'md' | 'lg' }>()

const initial = computed(() => [...props.name.trim()][0]?.toUpperCase() ?? '')
</script>

<template>
  <span class="avatar" :class="[`tone--${toneOf(seed)}`, `avatar--${size ?? 'md'}`, { 'avatar--square': square }]" aria-hidden="true">
    {{ initial }}
  </span>
</template>
