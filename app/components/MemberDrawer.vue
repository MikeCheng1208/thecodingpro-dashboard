<script setup lang="ts">
import type { Member, Order } from '~/types/api'

const props = defineProps<{ member: Member | null }>()
const emit = defineEmits<{ close: []; assign: [member: Member]; deleted: [member: Member] }>()

const api = useApi()
const { can, isOwner } = useAuth()

const canWrite = can('members.write')

// 這位會員的訂單要另外打訂單 API，沒有訂單權限就不顯示那一段
const canSeeOrders = can('orders.view')

const shown = shallowRef<Member | null>(props.member)
const orders = shallowRef<Order[]>([])
const total = ref(0)
const page = ref(0)
const loading = ref(false)
const error = ref<string | null>(null)
let requestId = 0

async function load(nextPage: number) {
  const member = shown.value
  if (!member || !canSeeOrders) return
  const id = ++requestId
  loading.value = true
  error.value = null
  try {
    const result = await api.listOrders({ memberId: member.id, page: nextPage })
    if (id !== requestId) return
    orders.value = nextPage === 1 ? result.data : [...orders.value, ...result.data]
    total.value = result.total
    page.value = nextPage
  } catch (e) {
    if (id === requestId) error.value = errorMessage(e, '訂單載入失敗，請再試一次')
  } finally {
    if (id === requestId) loading.value = false
  }
}

// ----- 刪除：會連同訂單一起刪而且不能復原，所以按下去先在原地問一次 -----
const confirmingDelete = ref(false)
const deleting = ref(false)
const deleteFailure = ref<string | null>(null)

watch(
  () => props.member?.id,
  () => {
    confirmingDelete.value = false
    deleteFailure.value = null
  },
)

async function remove() {
  const member = shown.value
  if (!member || deleting.value) return
  deleting.value = true
  deleteFailure.value = null
  try {
    await api.deleteMember(member.id)
    confirmingDelete.value = false
    emit('deleted', member)
  } catch (e) {
    deleteFailure.value = errorMessage(e, '刪除失敗，請再試一次')
    confirmingDelete.value = false
  } finally {
    deleting.value = false
  }
}

watch(
  () => props.member,
  (member) => {
    if (!member) return
    const changed = member.id !== shown.value?.id || page.value === 0
    shown.value = member
    if (changed) {
      orders.value = []
      total.value = 0
      page.value = 0
      load(1)
    }
  },
  { immediate: true },
)
</script>

<template>
  <BaseDialog :open="member !== null" :label="shown ? `會員 ${shown.name}` : '會員詳情'" @close="emit('close')">
    <template v-if="shown">
      <header class="dialog__head">
        <h2 class="dialog__title">會員詳情</h2>
        <div class="dialog__tools">
          <button type="button" class="icon-btn" aria-label="關閉會員詳情" @click="emit('close')">
            <SvgIcon name="close" />
          </button>
        </div>
      </header>

      <div class="dialog__body">
        <div class="profile">
          <AppAvatar :name="shown.name" :seed="shown.id" size="lg" />
          <div class="cell-stack">
            <p class="profile__name">{{ shown.name }}</p>
            <p class="muted num">{{ formatDate(shown.createdAt) }} 加入</p>
          </div>
        </div>

        <dl v-if="shown.email !== undefined" class="facts">
          <div class="facts__row">
            <dt>Email</dt>
            <dd>
              <span class="truncate">{{ shown.email }}</span>
              <CopyButton :text="shown.email" label="複製 Email" />
            </dd>
          </div>
        </dl>

        <dl class="pair" :class="{ 'pair--single': shown.totalSpent === undefined }">
          <div class="tone--blue">
            <dt>訂單數</dt>
            <dd class="pair__value">{{ shown.orderCount }}<span class="stat__unit">筆</span></dd>
          </div>
          <div v-if="shown.totalSpent !== undefined" class="tone--green">
            <dt>累計消費</dt>
            <dd class="pair__value">{{ formatCurrency(shown.totalSpent) }}</dd>
          </div>
        </dl>

        <!-- 只有擁有者拿得到 admin 欄位，也只有擁有者能指派 -->
        <section v-if="isOwner && shown.admin !== undefined" class="section">
          <h3 class="section__title">後台權限</h3>
          <div class="access-card">
            <template v-if="shown.admin">
              <span class="access-card__icon tone--blue" aria-hidden="true"><SvgIcon name="shield" /></span>
              <p class="access-card__text">
                <strong>管理員，等級是「{{ shown.admin.levelName }}」</strong>
                <span>換等級、重設密碼或拔除，到管理員頁處理。</span>
              </p>
              <NuxtLink class="btn btn--secondary btn--sm" to="/admins">前往管理員頁</NuxtLink>
            </template>
            <template v-else>
              <span class="access-card__icon" aria-hidden="true"><SvgIcon name="lock" /></span>
              <p class="access-card__text">
                <strong>不能登入後台</strong>
                <span>指派成管理員後，就能用這個 Email 登入。</span>
              </p>
              <button type="button" class="btn btn--secondary btn--sm" @click="emit('assign', shown)">指派為管理員</button>
            </template>
          </div>
        </section>

        <section v-if="canSeeOrders" class="section">
          <h3 class="section__title">訂單</h3>

          <ul v-if="orders.length > 0" class="order-list">
            <li v-for="order in orders" :key="order.id" class="order-list__item">
              <NuxtLink
                class="order-list__link"
                :to="{ path: '/orders', query: { q: order.orderNo, order: order.id } }"
                :aria-label="`查看訂單 ${order.orderNo}`"
              >
                <span class="with-dot">
                  <span class="dot" :class="`tone--${toneOf(order.course.id)}`" aria-hidden="true" />
                  <span class="truncate">{{ order.course.name }}</span>
                </span>
                <span v-if="order.amount !== undefined" class="num" :class="{ 'is-void': order.status === 'cancelled' }">{{ formatCurrency(order.amount) }}</span>
                <span v-else />
                <span class="cell-sub num"><span class="mono">{{ order.orderNo }}</span> · {{ formatDate(order.createdAt) }}</span>
                <StatusBadge :tone="order.status" style="justify-self: end">{{ ORDER_STATUS_LABEL[order.status] }}</StatusBadge>
              </NuxtLink>
            </li>
          </ul>

          <div v-else-if="loading" class="order-list" aria-hidden="true">
            <div v-for="row in Math.min(Math.max(shown.orderCount, 1), 4)" :key="row" class="order-list__item">
              <div class="order-list__link">
                <span class="skeleton" style="width: 62%" />
                <span class="skeleton" style="width: 56px" />
                <span class="skeleton" style="width: 78%; margin-top: 10px" />
              </div>
            </div>
          </div>

          <p v-else-if="!error" class="muted">這位會員還沒有訂單。</p>

          <p v-if="error" class="notice" role="alert">
            <SvgIcon name="alert" />
            {{ error }}
          </p>
          <button v-if="error" type="button" class="btn btn--secondary" @click="load(page + 1)">重新載入訂單</button>
          <button v-else-if="orders.length > 0 && orders.length < total" type="button" class="btn btn--secondary" :disabled="loading" @click="load(page + 1)">
            <span v-if="loading" class="spinner" aria-hidden="true" />
            載入更多訂單（還有 {{ total - orders.length }} 筆）
          </button>
        </section>
      </div>

      <footer v-if="canWrite" class="dialog__foot">
        <p v-if="deleteFailure" class="notice" role="alert">
          <SvgIcon name="alert" />
          {{ deleteFailure }}
        </p>

        <!-- 管理員不能直接刪，要先由擁有者拔除；只有擁有者拿得到 admin 欄位，其他人靠後端回的錯誤訊息 -->
        <p v-if="shown.admin" class="dialog__note">
          <SvgIcon name="lock" />
          這位會員是管理員，要先拔除管理員身分才能刪除。
        </p>

        <template v-else-if="confirmingDelete">
          <div class="confirm">
            <p class="confirm__title">確定刪除會員「{{ shown.name }}」？</p>
            <p v-if="shown.orderCount > 0" class="muted">
              他的 {{ shown.orderCount }} 筆訂單會一起刪掉，營業額與訂單統計會跟著減少。刪除之後不能復原。
            </p>
            <p v-else class="muted">這位會員沒有訂單。刪除之後不能復原。</p>
          </div>
          <div class="dialog__actions dialog__actions--fill">
            <button type="button" class="btn btn--secondary" :disabled="deleting" @click="confirmingDelete = false">先不要</button>
            <button type="button" class="btn btn--danger-solid" :disabled="deleting" @click="remove">
              <span v-if="deleting" class="spinner" aria-hidden="true" />
              {{ shown.orderCount > 0 ? `刪除會員與 ${shown.orderCount} 筆訂單` : '確定刪除會員' }}
            </button>
          </div>
        </template>

        <div v-else class="dialog__actions">
          <button type="button" class="btn btn--danger" @click="confirmingDelete = true">
            <SvgIcon name="trash" />
            刪除會員
          </button>
        </div>
      </footer>
    </template>
  </BaseDialog>
</template>
