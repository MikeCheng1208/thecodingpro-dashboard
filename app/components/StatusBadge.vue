<script setup lang="ts">
defineProps<{ tone: 'paid' | 'pending' | 'cancelled' }>()
</script>

<template>
  <span class="badge" :class="`badge--${tone}`"><slot /></span>
</template>
