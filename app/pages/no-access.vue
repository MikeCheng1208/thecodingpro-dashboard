<script setup lang="ts">
definePageMeta({ title: '沒有可以看的內容' })
useHead({ title: '沒有可以看的內容' })

const { session } = useAuth()
</script>

<template>
  <div class="panel">
    <EmptyState
      icon="lock"
      title="你的等級還沒有開放任何內容"
      :text="`「${session?.level?.name ?? '目前的等級'}」沒有勾選任何權限。請擁有者到「管理員 › 等級與權限」幫這個等級開放權限，開放後重新整理就看得到。`"
    />
  </div>
</template>
