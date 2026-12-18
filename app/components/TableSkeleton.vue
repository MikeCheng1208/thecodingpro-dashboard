<script setup lang="ts">
// 第一次載入時的骨架列；widths 是每一欄骨架條的寬度（百分比）
defineProps<{ widths: number[]; rows?: number }>()
</script>

<template>
  <tbody aria-hidden="true">
    <tr v-for="row in rows ?? 8" :key="row">
      <td v-for="(width, index) in widths" :key="index" :data-cell="index === 0 ? 'primary' : index === 1 ? 'secondary' : 'hidden'">
        <span class="skeleton" :style="{ width: `${Math.max(24, width - ((row * 7 + index * 3) % 5) * 6)}%` }" />
      </td>
    </tr>
  </tbody>
</template>
