<script setup lang="ts">
// 管理員與等級是同一區的兩個分頁
const route = useRoute()

const TABS = [
  { to: '/admins', label: '管理員' },
  { to: '/admins/levels', label: '等級與權限' },
]
</script>

<template>
  <nav class="segmented" aria-label="管理員設定">
    <NuxtLink v-for="tab in TABS" :key="tab.to" :to="tab.to" class="segmented__option" :aria-current="route.path === tab.to ? 'page' : undefined">
      {{ tab.label }}
    </NuxtLink>
  </nav>
</template>
