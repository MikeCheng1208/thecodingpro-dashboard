<script setup lang="ts">
import type { Admin, Paginated } from '~/types/api'

definePageMeta({ title: '管理員', subtitle: '誰能登入後台，以及他們能看到什麼' })
useHead({ title: '管理員' })

const api = useApi()
const list = useListQuery()

const page = computed(() => list.positiveInt('page').value ?? 1)

const result = shallowRef<Paginated<Admin> | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
let requestId = 0

async function load() {
  const id = ++requestId
  loading.value = true
  error.value = null
  try {
    const next = await api.listAdmins(page.value)
    if (id !== requestId) return
    // 拔除最後一頁的最後一位之後，這一頁會變空，往前退一頁
    if (next.data.length === 0 && next.total > 0 && page.value > 1) {
      setPage(Math.ceil(next.total / next.pageSize))
      return
    }
    result.value = next
  } catch (e) {
    if (id === requestId) error.value = errorMessage(e, '管理員載入失敗，請再試一次')
  } finally {
    if (id === requestId) loading.value = false
  }
}

watch(page, load, { immediate: true })

const admins = computed(() => result.value?.data ?? [])
const setPage = (value: number) => list.patch({ page: value === 1 ? null : value }, 'push')

// ----- 新增與管理共用一個彈窗 -----
const modalOpen = ref(false)
const editing = shallowRef<Admin | null>(null)

function openCreate() {
  editing.value = null
  modalOpen.value = true
}

function openEdit(admin: Admin) {
  editing.value = admin
  modalOpen.value = true
}

function onChanged() {
  // 新指派的管理員排在第一頁最前面
  if (editing.value === null && page.value !== 1) setPage(1)
  else load()
}
</script>

<template>
  <div class="toolbar">
    <AdminTabs />
    <button type="button" class="btn btn--primary" @click="openCreate">
      <SvgIcon name="plus" />
      新增管理員
    </button>
  </div>

  <div class="panel" :aria-busy="loading">
    <div class="panel__progress" aria-hidden="true" />

    <EmptyState v-if="error && !result" icon="alert" title="管理員載入失敗" :text="error">
      <button type="button" class="btn btn--secondary" @click="load">重新載入管理員</button>
    </EmptyState>

    <EmptyState
      v-else-if="result && admins.length === 0"
      icon="shield"
      title="還沒有管理員"
      text="把會員指派成管理員，對方就能用自己的 Email 登入後台，只看得到等級開放的內容。"
    >
      <button type="button" class="btn btn--secondary" @click="openCreate">新增第一位管理員</button>
    </EmptyState>

    <table v-else class="table">
      <colgroup>
        <col>
        <col style="width: 200px">
        <col style="width: 172px">
        <col style="width: 112px">
      </colgroup>
      <thead>
        <tr>
          <th scope="col">管理員</th>
          <th scope="col">等級</th>
          <th scope="col">指派時間</th>
          <th scope="col"><span class="sr-only">操作</span></th>
        </tr>
      </thead>
      <TableSkeleton v-if="!result" :widths="[70, 45, 60, 0]" :rows="4" />
      <tbody v-else>
        <tr v-for="admin in admins" :key="admin.memberId" class="table__row" @click="openEdit(admin)">
          <td data-cell="primary">
            <div class="person">
              <AppAvatar :name="admin.name" :seed="admin.memberId" />
              <div class="cell-stack">
                <button type="button" class="row-open" :aria-label="`管理 ${admin.name}`" @click.stop="openEdit(admin)">
                  {{ admin.name }}
                </button>
                <span class="cell-sub truncate">{{ admin.email }}</span>
              </div>
            </div>
          </td>
          <td data-cell="amount">
            <span class="role-chip">
              <SvgIcon name="shield" />
              {{ admin.level.name }}
            </span>
          </td>
          <td data-cell="meta" class="num muted nowrap">
            <span class="m-label">指派於</span>
            {{ formatDateTime(admin.assignedAt) }}
          </td>
          <td data-cell="hidden" class="end">
            <span class="row-hint muted" aria-hidden="true">
              管理
              <SvgIcon name="chevron-right" />
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <AppPagination
    v-if="result && result.total > result.pageSize"
    :page="result.page"
    :page-size="result.pageSize"
    :total="result.total"
    unit="位管理員"
    @change="setPage"
  />

  <p class="page-note">
    <SvgIcon name="lock" />
    擁有者帳號不在這份名單裡，也不能被拔除。擁有者的密碼設定在後端的環境變數。
  </p>

  <AdminModal :open="modalOpen" :admin="editing" @close="modalOpen = false" @changed="onChanged" />
</template>
