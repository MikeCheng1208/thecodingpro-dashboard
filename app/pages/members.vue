<script setup lang="ts">
import type { Member, Paginated } from '~/types/api'

definePageMeta({ title: '會員', subtitle: '查看會員資料與消費紀錄' })
useHead({ title: '會員' })

const api = useApi()
const toast = useToast()
const list = useListQuery()
const { can, isOwner } = useAuth()

const canEmail = can('members.email')
const canSpending = can('members.spending')
// 新增與刪除共用一個權限
const canWrite = can('members.write')

const q = list.text('q')
const page = computed(() => list.positiveInt('page').value ?? 1)
const openId = list.positiveInt('member')
const keyword = list.searchBox()

const result = shallowRef<Paginated<Member> | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
let requestId = 0

async function load() {
  const id = ++requestId
  loading.value = true
  error.value = null
  try {
    const next = await api.listMembers({ q: q.value || undefined, page: page.value })
    if (id !== requestId) return
    // 刪掉最後一頁的最後一位之後，這一頁會變空，往前退一頁
    if (next.data.length === 0 && next.total > 0 && page.value > 1) {
      setPage(Math.ceil(next.total / next.pageSize))
      return
    }
    result.value = next
  } catch (e) {
    if (id === requestId) error.value = errorMessage(e, '會員載入失敗，請再試一次')
  } finally {
    if (id === requestId) loading.value = false
  }
}

watch([q, page], load, { immediate: true })

const members = computed(() => result.value?.data ?? [])
const openMember = computed<Member | null>(() => members.value.find((m) => m.id === openId.value) ?? null)

watch([openId, result], () => {
  if (openId.value !== null && result.value && !openMember.value) list.patch({ member: null })
})

const openDrawer = (member: Member) => list.patch({ member: member.id })
const closeDrawer = () => list.patch({ member: null })
const setPage = (value: number) => list.patch({ page: value === 1 ? null : value }, 'push')

// 擁有者可以在會員抽屜直接把人指派成管理員
const assigning = shallowRef<Member | null>(null)

// ----- 新增與刪除 -----
const creating = ref(false)

function onCreated(member: Member) {
  creating.value = false
  toast.show(`已新增會員「${member.name}」`)
  // 新會員排在第一頁最前面；有搜尋條件時可能被濾掉，所以一起清掉
  if (q.value !== '' || page.value !== 1) clearSearch()
  else load()
}

async function onDeleted(member: Member) {
  toast.show(member.orderCount > 0 ? `已刪除會員「${member.name}」與 ${member.orderCount} 筆訂單` : `已刪除會員「${member.name}」`)
  await closeDrawer()
  load()
}

function clearSearch() {
  keyword.value = ''
  list.patch({ q: null, page: null }, 'push')
}
</script>

<template>
  <div class="toolbar">
    <SearchField v-model="keyword" :label="canEmail ? '搜尋姓名或 Email' : '搜尋姓名'" />
    <button v-if="canWrite" type="button" class="btn btn--primary" @click="creating = true">
      <SvgIcon name="plus" />
      新增會員
    </button>
  </div>

  <div class="panel" :aria-busy="loading">
    <div class="panel__progress" aria-hidden="true" />

    <EmptyState v-if="error && !result" icon="alert" title="會員載入失敗" :text="error">
      <button type="button" class="btn btn--secondary" @click="load">重新載入會員</button>
    </EmptyState>

    <EmptyState
      v-else-if="result && members.length === 0"
      :title="q ? '找不到符合的會員' : '還沒有會員'"
      :text="q ? (canEmail ? '換個姓名或 Email 再找一次。' : '這裡只能用姓名搜尋，換個姓名再找一次。') : canWrite ? '新增第一位會員，之後就能幫他建立訂單紀錄或指派成管理員。' : '有人新增會員後，會員會出現在這裡。'"
    >
      <button v-if="q" type="button" class="btn btn--secondary" @click="clearSearch">清除搜尋條件</button>
      <button v-else-if="canWrite" type="button" class="btn btn--secondary" @click="creating = true">新增第一位會員</button>
    </EmptyState>

    <table v-else class="table">
      <colgroup>
        <col>
        <col v-if="canEmail">
        <col style="width: 148px">
        <col style="width: 104px">
        <col v-if="canSpending" style="width: 148px">
      </colgroup>
      <thead>
        <tr>
          <th scope="col">姓名</th>
          <th v-if="canEmail" scope="col">Email</th>
          <th scope="col">加入時間</th>
          <th scope="col" class="end">訂單數</th>
          <th v-if="canSpending" scope="col" class="end">累計消費</th>
        </tr>
      </thead>
      <TableSkeleton v-if="!result" :widths="[60, 80, 70, 30, 50].slice(0, 3 + Number(canEmail) + Number(canSpending))" :rows="10" />
      <tbody v-else>
        <tr
          v-for="member in members"
          :key="member.id"
          class="table__row"
          :class="{ 'is-active': member.id === openId }"
          @click="openDrawer(member)"
        >
          <td data-cell="primary">
            <div class="person">
              <AppAvatar :name="member.name" :seed="member.id" />
              <button type="button" class="row-open" :aria-label="`查看會員 ${member.name}`" @click.stop="openDrawer(member)">
                {{ member.name }}
              </button>
              <span v-if="member.admin" class="role-chip" :title="`管理員，等級是${member.admin.levelName}`">
                <SvgIcon name="shield" />
                {{ member.admin.levelName }}
              </span>
            </div>
          </td>
          <td v-if="member.email !== undefined" data-cell="secondary" class="truncate muted">{{ member.email }}</td>
          <td data-cell="meta" class="num muted">
            <span class="m-label">加入於</span>
            {{ formatDate(member.createdAt) }}
          </td>
          <td data-cell="status" class="num end">
            {{ member.orderCount }}
            <span class="m-label">筆訂單</span>
          </td>
          <td v-if="member.totalSpent !== undefined" data-cell="amount" class="num end nowrap">{{ formatCurrency(member.totalSpent) }}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <AppPagination v-if="result && result.total > 0" :page="result.page" :page-size="result.pageSize" :total="result.total" unit="位會員" @change="setPage" />

  <MemberDrawer :member="openMember" @close="closeDrawer" @assign="assigning = $event" @deleted="onDeleted" />

  <MemberModal v-if="canWrite" :open="creating" @close="creating = false" @saved="onCreated" />

  <AdminModal v-if="isOwner" :open="assigning !== null" :member="assigning" @close="assigning = null" @changed="load" />
</template>
