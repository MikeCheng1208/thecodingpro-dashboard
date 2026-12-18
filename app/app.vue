<script setup lang="ts">
useHead({
  titleTemplate: (title) => (title ? `${title}｜課程後台` : '課程後台'),
})
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <ToastHost />
</template>
