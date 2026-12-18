<script setup lang="ts">
import type { Course, Paginated } from '~/types/api'

definePageMeta({ title: '課程', subtitle: '課程的價格與上架狀態' })
useHead({ title: '課程' })

const api = useApi()
const toast = useToast()
const list = useListQuery()
const { can } = useAuth()

const canPrice = can('courses.price')
const canWrite = can('courses.write')

const page = computed(() => list.positiveInt('page').value ?? 1)

const result = shallowRef<Paginated<Course> | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
let requestId = 0

async function load() {
  const id = ++requestId
  loading.value = true
  error.value = null
  try {
    const next = await api.listCourses(page.value)
    if (id === requestId) result.value = next
  } catch (e) {
    if (id === requestId) error.value = errorMessage(e, '課程載入失敗，請再試一次')
  } finally {
    if (id === requestId) loading.value = false
  }
}

watch(page, load, { immediate: true })

const courses = computed(() => result.value?.data ?? [])
const publishedCount = computed(() => courses.value.filter((c) => c.isPublished).length)
const setPage = (value: number) => list.patch({ page: value === 1 ? null : value }, 'push')

// ----- 新增與編輯共用一個彈窗 -----
const modalOpen = ref(false)
const editing = shallowRef<Course | null>(null)

function openCreate() {
  editing.value = null
  modalOpen.value = true
}

function openEdit(course: Course) {
  if (!canWrite) return
  editing.value = course
  modalOpen.value = true
}

function onSaved(course: Course, created: boolean) {
  modalOpen.value = false
  toast.show(created ? `已新增課程「${course.name}」` : `已儲存「${course.name}」`)
  // 新課程排在第一頁最前面，所以新增後回到第一頁
  if (created && page.value !== 1) setPage(1)
  else load()
}
</script>

<template>
  <div class="toolbar">
    <p class="toolbar__count num">
      <template v-if="result">共 <strong>{{ result.total }}</strong> 門課程<template v-if="result.total <= result.pageSize">，<strong>{{ publishedCount }}</strong> 門上架中</template></template>
      <span v-else class="skeleton" style="width: 140px" />
    </p>
    <button v-if="canWrite" type="button" class="btn btn--primary" @click="openCreate">
      <SvgIcon name="plus" />
      新增課程
    </button>
  </div>

  <div class="panel" :aria-busy="loading">
    <div class="panel__progress" aria-hidden="true" />

    <EmptyState v-if="error && !result" icon="alert" title="課程載入失敗" :text="error">
      <button type="button" class="btn btn--secondary" @click="load">重新載入課程</button>
    </EmptyState>

    <EmptyState
      v-else-if="result && courses.length === 0"
      icon="courses"
      title="還沒有課程"
      :text="canWrite ? '新增第一門課程，設定好名稱與價格就能上架。' : '有人新增課程後，課程會出現在這裡。'"
    />

    <table v-else class="table">
      <colgroup>
        <col>
        <col v-if="canPrice" style="width: 148px">
        <col style="width: 148px">
        <col v-if="canWrite" style="width: 112px">
      </colgroup>
      <thead>
        <tr>
          <th scope="col">名稱</th>
          <th v-if="canPrice" scope="col" class="end">價格</th>
          <th scope="col">上架狀態</th>
          <th v-if="canWrite" scope="col"><span class="sr-only">操作</span></th>
        </tr>
      </thead>
      <TableSkeleton v-if="!result" :widths="[55, 40, 45, 0].slice(0, 2 + Number(canPrice) + Number(canWrite))" :rows="8" />
      <tbody v-else>
        <tr v-for="course in courses" :key="course.id" :class="{ table__row: canWrite }" @click="openEdit(course)">
          <td data-cell="primary">
            <div class="person">
              <AppAvatar :name="course.name" :seed="course.id" square />
              <button v-if="canWrite" type="button" class="row-open" :aria-label="`編輯課程 ${course.name}`" @click.stop="openEdit(course)">
                {{ course.name }}
              </button>
              <span v-else class="row-title">{{ course.name }}</span>
            </div>
          </td>
          <td v-if="course.price !== undefined" data-cell="amount" class="num end">{{ formatCurrency(course.price) }}</td>
          <td data-cell="secondary">
            <StatusBadge :tone="course.isPublished ? 'paid' : 'cancelled'">{{ course.isPublished ? '上架中' : '未上架' }}</StatusBadge>
          </td>
          <td v-if="canWrite" data-cell="hidden" class="end">
            <span class="row-hint muted" aria-hidden="true">
              編輯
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
    unit="門課程"
    @change="setPage"
  />

  <CourseModal v-if="canWrite" :open="modalOpen" :course="editing" @close="modalOpen = false" @saved="onSaved" />
</template>
