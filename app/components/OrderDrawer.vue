<script setup lang="ts">
import type { Order } from '~/types/api'

const props = defineProps<{ order: Order | null; hasPrev: boolean; hasNext: boolean }>()
const emit = defineEmits<{ close: []; prev: []; next: []; updated: [order: Order] }>()

const api = useApi()
const toast = useToast()
const { can } = useAuth()

const canUpdate = can('orders.update')
const canSeeMembers = can('members.view')

// 抽屜滑出去的那 240ms 還要看得到內容，所以留著最後一筆
const shown = shallowRef<Order | null>(props.order)
watch(
  () => props.order,
  (order) => {
    if (order) shown.value = order
  },
)

// 改狀態之後不能復原，所以按下去先在原地問一次
const confirming = ref<'paid' | 'cancelled' | null>(null)
const saving = ref(false)
const failure = ref<string | null>(null)

watch(
  () => props.order?.id,
  () => {
    confirming.value = null
    failure.value = null
  },
)

const CONFIRM = {
  paid: { title: '確定改為已付款？', text: '付款時間會記為現在，之後不能再修改。', action: '確定改為已付款', done: '已改為已付款' },
  cancelled: { title: '確定取消這筆訂單？', text: '取消之後不能復原，會員需要重新下單。', action: '確定取消訂單', done: '已取消' },
} as const

async function submit() {
  const order = shown.value
  const next = confirming.value
  if (!order || !next) return
  saving.value = true
  failure.value = null
  try {
    const updated = await api.updateOrderStatus(order.id, next)
    confirming.value = null
    emit('updated', updated)
    toast.show(`訂單 ${updated.orderNo} ${CONFIRM[next].done}`)
  } catch (e) {
    failure.value = errorMessage(e, '狀態更新失敗，請再試一次')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BaseDialog :open="order !== null" :label="shown ? `訂單 ${shown.orderNo}` : '訂單詳情'" @close="emit('close')">
    <template v-if="shown">
      <header class="dialog__head">
        <h2 class="dialog__title">訂單詳情</h2>
        <div class="dialog__tools">
          <button type="button" class="icon-btn" aria-label="上一筆訂單" title="上一筆訂單" :disabled="!hasPrev" @click="emit('prev')">
            <SvgIcon name="chevron-up" />
          </button>
          <button type="button" class="icon-btn" aria-label="下一筆訂單" title="下一筆訂單" :disabled="!hasNext" @click="emit('next')">
            <SvgIcon name="chevron-down" />
          </button>
          <span class="divider" aria-hidden="true" />
          <button type="button" class="icon-btn" aria-label="關閉訂單詳情" @click="emit('close')">
            <SvgIcon name="close" />
          </button>
        </div>
      </header>

      <div class="dialog__body">
        <div class="hero-amount" :class="`hero-amount--${shown.status}`">
          <StatusBadge :tone="shown.status">{{ ORDER_STATUS_LABEL[shown.status] }}</StatusBadge>
          <p v-if="shown.amount !== undefined" class="hero-amount__value" :class="{ 'is-void': shown.status === 'cancelled' }">{{ formatCurrency(shown.amount) }}</p>
          <p class="hero-amount__title with-dot">
            <span class="dot" :class="`tone--${toneOf(shown.course.id)}`" aria-hidden="true" />
            {{ shown.course.name }}
          </p>
        </div>

        <section class="section">
          <h3 class="section__title">訂單</h3>
          <dl class="facts">
            <div class="facts__row">
              <dt>訂單編號</dt>
              <dd>
                <span class="mono">{{ shown.orderNo }}</span>
                <CopyButton :text="shown.orderNo" label="複製訂單編號" />
              </dd>
            </div>
            <div class="facts__row">
              <dt>建立時間</dt>
              <dd class="num">{{ formatDateTime(shown.createdAt) }}</dd>
            </div>
            <div class="facts__row">
              <dt>付款時間</dt>
              <dd v-if="shown.paidAt" class="num">{{ formatDateTime(shown.paidAt) }}</dd>
              <dd v-else class="muted">{{ shown.status === 'cancelled' ? '未付款就取消了' : '尚未付款' }}</dd>
            </div>
          </dl>
        </section>

        <section class="section">
          <h3 class="section__title">會員</h3>
          <dl class="facts">
            <div class="facts__row">
              <dt>姓名</dt>
              <dd>
                <AppAvatar :name="shown.member.name" :seed="shown.member.id" size="sm" />
                <span style="margin-left: 4px">{{ shown.member.name }}</span>
              </dd>
            </div>
            <div v-if="shown.member.email" class="facts__row">
              <dt>Email</dt>
              <dd>
                <span class="truncate">{{ shown.member.email }}</span>
                <CopyButton :text="shown.member.email" label="複製 Email" />
              </dd>
            </div>
          </dl>
          <p v-if="canSeeMembers">
            <NuxtLink class="link" :to="{ path: '/members', query: { q: shown.member.email ?? shown.member.name, member: shown.member.id } }">
              查看 {{ shown.member.name }} 的所有訂單
              <SvgIcon name="arrow-right" />
            </NuxtLink>
          </p>
        </section>
      </div>

      <footer class="dialog__foot">
        <p v-if="failure" class="notice" role="alert">
          <SvgIcon name="alert" />
          {{ failure }}
        </p>

        <template v-if="shown.status !== 'pending'">
          <p class="dialog__note">
            <SvgIcon :name="shown.status === 'paid' ? 'check-circle' : 'alert'" />
            {{ shown.status === 'paid' ? '已付款的訂單不能再修改狀態。' : '已取消的訂單不能再修改狀態。' }}
          </p>
        </template>

        <p v-else-if="!canUpdate" class="dialog__note">
          <SvgIcon name="lock" />
          這筆訂單還沒付款。你的等級不能修改訂單狀態。
        </p>

        <template v-else-if="confirming">
          <div class="confirm">
            <p class="confirm__title">{{ CONFIRM[confirming].title }}</p>
            <p class="muted">{{ CONFIRM[confirming].text }}</p>
          </div>
          <div class="dialog__actions dialog__actions--fill">
            <button type="button" class="btn btn--secondary" :disabled="saving" @click="confirming = null">先不要</button>
            <button type="button" class="btn" :class="confirming === 'paid' ? 'btn--primary' : 'btn--danger-solid'" :disabled="saving" @click="submit">
              <span v-if="saving" class="spinner" aria-hidden="true" />
              {{ CONFIRM[confirming].action }}
            </button>
          </div>
        </template>

        <div v-else class="dialog__actions dialog__actions--fill">
          <button type="button" class="btn btn--danger" @click="confirming = 'cancelled'">取消訂單</button>
          <button type="button" class="btn btn--primary" @click="confirming = 'paid'">改為已付款</button>
        </div>
      </footer>
    </template>
  </BaseDialog>
</template>
