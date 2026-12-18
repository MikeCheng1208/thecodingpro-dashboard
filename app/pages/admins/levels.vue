<script setup lang="ts">
import type { AdminLevel, PermissionItem } from '~/types/api'

definePageMeta({ title: '管理員', subtitle: '誰能登入後台，以及他們能看到什麼' })
useHead({ title: '等級與權限' })

const api = useApi()
const toast = useToast()

const levels = shallowRef<AdminLevel[] | null>(null)
const catalog = shallowRef<PermissionItem[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    // 權限項目是後端寫死的清單，拿一次就好
    const [nextLevels, nextCatalog] = await Promise.all([
      api.listAdminLevels(),
      catalog.value.length > 0 ? catalog.value : api.listPermissions(),
    ])
    levels.value = nextLevels
    catalog.value = nextCatalog
  } catch (e) {
    error.value = errorMessage(e, '等級載入失敗，請再試一次')
  } finally {
    loading.value = false
  }
}

load()

const groups = computed(() => groupPermissions(catalog.value))

// ----- 新增與編輯共用一個彈窗 -----
const modalOpen = ref(false)
const editing = shallowRef<AdminLevel | null>(null)

function openCreate() {
  editing.value = null
  modalOpen.value = true
}

function openEdit(level: AdminLevel) {
  editing.value = level
  modalOpen.value = true
}

function onSaved(level: AdminLevel, created: boolean) {
  modalOpen.value = false
  toast.show(created ? `已新增等級「${level.name}」` : `已儲存「${level.name}」`)
  load()
}

function onRemoved(level: AdminLevel) {
  modalOpen.value = false
  toast.show(`已刪除等級「${level.name}」`)
  load()
}
</script>

<template>
  <div class="toolbar">
    <AdminTabs />
    <button type="button" class="btn btn--primary" :disabled="catalog.length === 0" @click="openCreate">
      <SvgIcon name="plus" />
      新增等級
    </button>
  </div>

  <div v-if="error && !levels" class="panel">
    <EmptyState icon="alert" title="等級載入失敗" :text="error">
      <button type="button" class="btn btn--secondary" @click="load">重新載入等級</button>
    </EmptyState>
  </div>

  <div v-else-if="!levels" class="level-grid" aria-hidden="true">
    <div v-for="card in 3" :key="card" class="level-card">
      <span class="skeleton" style="width: 40%; height: 20px" />
      <span class="skeleton" style="width: 70%" />
      <span class="skeleton" style="width: 90%; height: 56px" />
    </div>
  </div>

  <div v-else-if="levels.length === 0" class="panel">
    <EmptyState
      icon="shield"
      title="還沒有等級"
      text="等級決定管理員能看哪些欄位、能不能改資料。先建立等級，才能把會員指派成管理員。"
    >
      <button type="button" class="btn btn--secondary" @click="openCreate">新增第一個等級</button>
    </EmptyState>
  </div>

  <div v-else class="level-grid" :aria-busy="loading">
    <article v-for="level in levels" :key="level.id" class="level-card">
      <header class="level-card__head">
        <span class="level-card__icon" :class="`tone--${toneOf(level.id)}`" aria-hidden="true"><SvgIcon name="shield" /></span>
        <div class="cell-stack">
          <h2 class="level-card__name truncate">{{ level.name }}</h2>
          <p class="cell-sub num">
            <NuxtLink v-if="level.adminCount > 0" class="link" to="/admins">{{ level.adminCount }} 位管理員</NuxtLink>
            <template v-else>還沒有人使用</template>
          </p>
        </div>
        <button type="button" class="btn btn--secondary btn--sm" :aria-label="`編輯等級 ${level.name}`" @click="openEdit(level)">
          <SvgIcon name="edit" />
          編輯
        </button>
      </header>

      <p v-if="level.description" class="level-card__desc">{{ level.description }}</p>

      <dl class="level-card__groups">
        <div v-for="group in groups" :key="group.name" class="level-card__group">
          <dt>{{ group.name }}</dt>
          <dd>
            <template v-for="item in group.items" :key="item.code">
              <span v-if="level.permissions.includes(item.code)" class="perm-chip">{{ item.label }}</span>
            </template>
            <span v-if="!group.items.some((item) => level.permissions.includes(item.code))" class="perm-chip perm-chip--off">不開放</span>
          </dd>
        </div>
      </dl>
    </article>
  </div>

  <LevelModal :open="modalOpen" :level="editing" :catalog="catalog" @close="modalOpen = false" @saved="onSaved" @removed="onRemoved" />
</template>
