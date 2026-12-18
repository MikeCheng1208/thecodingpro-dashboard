<script setup lang="ts">
const props = defineProps<{
  page: number
  pageSize: number
  total: number
  /** 量詞加名稱，例如「筆訂單」 */
  unit: string
}>()
const emit = defineEmits<{ change: [page: number] }>()

const pageCount = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const from = computed(() => (props.total === 0 ? 0 : (props.page - 1) * props.pageSize + 1))
const to = computed(() => Math.min(props.page * props.pageSize, props.total))

// 頁數多的時候固定顯示 7 格：頭、尾、目前頁附近，其餘收成省略號，換頁時按鈕位置不會跳動
const pages = computed<(number | 'gap')[]>(() => {
  const count = pageCount.value
  const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i)
  if (count <= 7) return range(1, count)
  if (props.page <= 4) return [...range(1, 5), 'gap', count]
  if (props.page >= count - 3) return [1, 'gap', ...range(count - 4, count)]
  return [1, 'gap', ...range(props.page - 1, props.page + 1), 'gap', count]
})
</script>

<template>
  <nav class="pager" aria-label="分頁">
    <p class="pager__info num">
      <template v-if="pageCount > 1">第 {{ from }}–{{ to }} {{ unit.charAt(0) }}，</template>共 {{ formatNumber(total) }} {{ unit }}
    </p>
    <div v-if="pageCount > 1" class="pager__pages">
      <button type="button" class="icon-btn" aria-label="上一頁" :disabled="page <= 1" @click="emit('change', page - 1)">
        <SvgIcon name="chevron-left" />
      </button>
      <!-- 手機放不下七格頁碼，改顯示「第幾頁／共幾頁」 -->
      <span class="pager__compact num">第 {{ page }} / {{ pageCount }} 頁</span>
      <template v-for="(item, index) in pages" :key="index">
        <span v-if="item === 'gap'" class="pager__gap" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          class="pager__page"
          :aria-label="`第 ${item} 頁`"
          :aria-current="item === page ? 'page' : undefined"
          @click="item !== page && emit('change', item)"
        >
          {{ item }}
        </button>
      </template>
      <button type="button" class="icon-btn" aria-label="下一頁" :disabled="page >= pageCount" @click="emit('change', page + 1)">
        <SvgIcon name="chevron-right" />
      </button>
    </div>
  </nav>
</template>
