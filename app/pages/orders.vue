<script setup lang="ts">
import type { Order, OrderList, OrderStatus, OrderSummary } from '~/types/api'

definePageMeta({ title: '訂單', subtitle: '訂單的付款狀態與營收' })
useHead({ title: '訂單' })

const STATUS_FILTERS: { value: OrderStatus | ''; label: string }[] = [
  { value: '', label: '全部' },
  { value: 'paid', label: '已付款' },
  { value: 'pending', label: '未付款' },
  { value: 'cancelled', label: '已取消' },
]

const api = useApi()
const list = useListQuery()
const { can } = useAuth()

// 這一頁的四種權限：看明細、看統計、看金額、看會員 Email
const canView = can('orders.view')
const canSummary = can('orders.summary')
const canAmount = can('orders.amount')
const canEmail = can('members.email')

const q = list.text('q')
const statusText = list.text('status')
const status = computed(() => (STATUS_FILTERS.some((f) => f.value && f.value === statusText.value) ? (statusText.value as OrderStatus) : undefined))
const page = computed(() => list.positiveInt('page').value ?? 1)
const openId = list.positiveInt('order')
const keyword = list.searchBox()

const result = shallowRef<OrderList | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
let requestId = 0

async function load() {
  const id = ++requestId
  loading.value = true
  error.value = null
  try {
    const next = await api.listOrders({ q: q.value || undefined, status: status.value, page: page.value })
    if (id === requestId) result.value = next
  } catch (e) {
    if (id === requestId) error.value = errorMessage(e, '訂單載入失敗，請再試一次')
  } finally {
    if (id === requestId) loading.value = false
  }
}

// 只看得到統計的人拿不到訂單列表，三張數字卡改從另一支 API 拿
const summaryOnly = shallowRef<OrderSummary | null>(null)
const summaryError = ref<string | null>(null)

async function loadSummary() {
  summaryError.value = null
  try {
    summaryOnly.value = await api.getOrderSummary()
  } catch (e) {
    summaryError.value = errorMessage(e, '統計載入失敗，請再試一次')
  }
}

if (canView) watch([q, status, page], load, { immediate: true })
else if (canSummary) loadSummary()

const orders = computed(() => result.value?.data ?? [])
const summary = computed(() => result.value?.summary ?? summaryOnly.value ?? undefined)
const isFiltered = computed(() => q.value !== '' || status.value !== undefined)
const averagePaid = computed(() => {
  const s = summary.value
  return s && s.paidCount > 0 ? Math.round(s.revenue / s.paidCount) : null
})

// ----- 抽屜 -----
const openIndex = computed(() => (openId.value === null ? -1 : orders.value.findIndex((o) => o.id === openId.value)))
const openOrder = computed<Order | null>(() => orders.value[openIndex.value] ?? null)

// 網址上的訂單不在這一頁（例如換了篩選條件）就把抽屜收起來
watch([openId, result], () => {
  if (openId.value !== null && result.value && openIndex.value === -1) list.patch({ order: null })
})

const openOrderDrawer = (order: Order) => list.patch({ order: order.id })
const closeDrawer = () => list.patch({ order: null })

function step(offset: number) {
  const next = orders.value[openIndex.value + offset]
  if (next) openOrderDrawer(next)
}

/** 狀態改完後原地更新那一列與數字卡，不重新抓列表，正在處理的訂單才不會從眼前消失 */
function onUpdated(updated: Order) {
  const current = result.value
  if (!current) return
  const data = current.data.map((o) => (o.id === updated.id ? updated : o))
  if (!current.summary) {
    result.value = { ...current, data }
    return
  }
  const summary = { ...current.summary, pendingCount: current.summary.pendingCount - 1 }
  if (updated.status === 'paid') {
    summary.paidCount += 1
    if (updated.amount !== undefined) summary.revenue += updated.amount
  }
  result.value = { ...current, summary, data }
  // 看得到統計卻看不到金額的人，營業額沒辦法在前端自己加，重新跟後端拿一次
  if (updated.status === 'paid' && updated.amount === undefined) {
    api.getOrderSummary().then(
      (fresh) => {
        if (result.value) result.value = { ...result.value, summary: fresh }
      },
      () => {},
    )
  }
}

const setStatus = (value: OrderStatus | '') => list.patch({ status: value, page: null }, 'push')
const setPage = (value: number) => list.patch({ page: value === 1 ? null : value }, 'push')

function clearFilters() {
  keyword.value = ''
  list.patch({ q: null, status: null, page: null }, 'push')
}
</script>

<template>
  <section v-if="canSummary" class="stats" aria-label="訂單統計">
    <div class="stat stat--hero">
      <p class="stat__label">營業額</p>
      <span class="stat__icon" aria-hidden="true"><SvgIcon name="revenue" /></span>
      <p class="stat__value">
        <span v-if="summary">{{ formatCurrency(summary.revenue) }}</span>
        <span v-else class="skeleton" style="width: 60%; height: 28px; margin: 6px 0" />
      </p>
      <p class="stat__meta num">
        <template v-if="averagePaid !== null">平均每筆 {{ formatCurrency(averagePaid) }}</template>
      </p>
    </div>
    <div class="stat tone--green">
      <p class="stat__label">已付款訂單</p>
      <span class="stat__icon" aria-hidden="true"><SvgIcon name="check-circle" /></span>
      <p class="stat__value">
        <template v-if="summary">{{ formatNumber(summary.paidCount) }}<span class="stat__unit">筆</span></template>
        <span v-else class="skeleton" style="width: 36%; height: 28px; margin: 6px 0" />
      </p>
      <p class="stat__meta">款項已經入帳</p>
    </div>
    <div class="stat tone--amber">
      <p class="stat__label">未付款訂單</p>
      <span class="stat__icon" aria-hidden="true"><SvgIcon name="clock" /></span>
      <p class="stat__value">
        <template v-if="summary">{{ formatNumber(summary.pendingCount) }}<span class="stat__unit">筆</span></template>
        <span v-else class="skeleton" style="width: 24%; height: 28px; margin: 6px 0" />
      </p>
      <p class="stat__meta">
        <button v-if="canView && summary && summary.pendingCount > 0 && status !== 'pending'" type="button" class="link" @click="setStatus('pending')">
          查看未付款訂單
          <SvgIcon name="arrow-right" />
        </button>
        <template v-else-if="summary && summary.pendingCount === 0">沒有待處理的訂單</template>
        <template v-else-if="summary">等待付款或手動處理</template>
      </p>
    </div>
  </section>

  <template v-if="!canView">
    <div class="panel">
      <EmptyState v-if="summaryError" icon="alert" title="統計載入失敗" :text="summaryError">
        <button type="button" class="btn btn--secondary" @click="loadSummary">重新載入統計</button>
      </EmptyState>
      <EmptyState v-else icon="lock" title="你的等級只能看統計數字" text="訂單明細沒有開放給這個等級。需要查看個別訂單時，請擁有者調整等級的權限。" />
    </div>
  </template>

  <template v-else>
  <div class="toolbar">
    <SearchField v-model="keyword" :label="canEmail ? '搜尋訂單編號或會員 Email' : '搜尋訂單編號'" />
    <div class="segmented" role="group" aria-label="訂單狀態">
      <button
        v-for="filter in STATUS_FILTERS"
        :key="filter.value"
        type="button"
        class="segmented__option"
        :aria-pressed="(status ?? '') === filter.value"
        @click="setStatus(filter.value)"
      >
        <span v-if="filter.value" class="segmented__dot" :data-status="filter.value" aria-hidden="true" />
        {{ filter.label }}
      </button>
    </div>
  </div>

  <div class="panel" :aria-busy="loading">
    <div class="panel__progress" aria-hidden="true" />

    <EmptyState v-if="error && !result" icon="alert" title="訂單載入失敗" :text="error">
      <button type="button" class="btn btn--secondary" @click="load">重新載入訂單</button>
    </EmptyState>

    <EmptyState
      v-else-if="result && orders.length === 0"
      :title="isFiltered ? '找不到符合的訂單' : '還沒有訂單'"
      :text="isFiltered ? (canEmail ? '換個關鍵字，或清除篩選條件再找一次。' : '這裡只能用訂單編號搜尋。換個編號，或清除篩選條件再找一次。') : '有人下單後，訂單會出現在這裡。'"
    >
      <button v-if="isFiltered" type="button" class="btn btn--secondary" @click="clearFilters">清除篩選條件</button>
    </EmptyState>

    <table v-else class="table">
      <colgroup>
        <col style="width: 176px">
        <col>
        <col>
        <col v-if="canAmount" style="width: 112px">
        <col style="width: 112px">
        <col style="width: 172px">
      </colgroup>
      <thead>
        <tr>
          <th scope="col">訂單編號</th>
          <th scope="col">會員</th>
          <th scope="col">課程</th>
          <th v-if="canAmount" scope="col" class="end">金額</th>
          <th scope="col">狀態</th>
          <th scope="col">建立時間</th>
        </tr>
      </thead>
      <TableSkeleton v-if="!result" :widths="canAmount ? [70, 80, 75, 50, 55, 70] : [70, 80, 75, 55, 70]" :rows="10" />
      <tbody v-else>
        <tr
          v-for="order in orders"
          :key="order.id"
          class="table__row"
          :class="{ 'is-active': order.id === openId }"
          @click="openOrderDrawer(order)"
        >
          <td data-cell="primary">
            <button type="button" class="row-open mono" :aria-label="`查看訂單 ${order.orderNo}`" @click.stop="openOrderDrawer(order)">
              {{ order.orderNo }}
            </button>
          </td>
          <td data-cell="secondary">
            <div class="person">
              <AppAvatar :name="order.member.name" :seed="order.member.id" />
              <div class="cell-stack">
                <span class="truncate">{{ order.member.name }}</span>
                <span v-if="order.member.email" class="cell-sub truncate">{{ order.member.email }}</span>
              </div>
            </div>
          </td>
          <td data-cell="meta">
            <span class="with-dot">
              <span class="dot" :class="`tone--${toneOf(order.course.id)}`" aria-hidden="true" />
              <span>{{ order.course.name }}</span>
            </span>
            <span class="m-label num">{{ formatDateTime(order.createdAt) }}</span>
          </td>
          <td v-if="order.amount !== undefined" data-cell="amount" class="num end nowrap">
            <span :class="{ 'is-void': order.status === 'cancelled' }">{{ formatCurrency(order.amount) }}</span>
          </td>
          <td data-cell="status">
            <StatusBadge :tone="order.status">{{ ORDER_STATUS_LABEL[order.status] }}</StatusBadge>
          </td>
          <td data-cell="hidden" class="num muted nowrap">{{ formatDateTime(order.createdAt) }}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <AppPagination v-if="result && result.total > 0" :page="result.page" :page-size="result.pageSize" :total="result.total" unit="筆訂單" @change="setPage" />

  <OrderDrawer
    :order="openOrder"
    :has-prev="openIndex > 0"
    :has-next="openIndex > -1 && openIndex < orders.length - 1"
    @close="closeDrawer"
    @prev="step(-1)"
    @next="step(1)"
    @updated="onUpdated"
  />
  </template>
</template>
