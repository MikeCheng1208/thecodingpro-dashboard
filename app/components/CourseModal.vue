<script setup lang="ts">
import type { Course } from '~/types/api'

const props = defineProps<{ open: boolean; course: Course | null }>()
const emit = defineEmits<{ close: []; saved: [course: Course, created: boolean] }>()

const api = useApi()

const NAME_MAX = 50

const name = ref('')
const price = ref('')
const isPublished = ref(false)
const errors = reactive<{ name?: string; price?: string }>({})
const failure = ref<string | null>(null)
const saving = ref(false)
// 彈窗淡出時標題不要從「編輯」跳成「新增」
const isEdit = ref(false)

const nameInput = ref<HTMLInputElement>()
const priceInput = ref<HTMLInputElement>()

watch(
  () => props.open,
  (open) => {
    if (!open) return
    isEdit.value = props.course !== null
    name.value = props.course?.name ?? ''
    price.value = props.course?.price !== undefined ? String(props.course.price) : ''
    isPublished.value = props.course?.isPublished ?? false
    errors.name = errors.price = undefined
    failure.value = null
    nextTick(() => nameInput.value?.focus())
  },
)

// 字數用 code point 算，跟後端一致：中文與 emoji 都算一個字
const nameLength = computed(() => [...name.value.trim()].length)

function validate() {
  errors.name = nameLength.value === 0 ? '請輸入課程名稱' : nameLength.value > NAME_MAX ? `課程名稱最多 ${NAME_MAX} 個字，現在是 ${nameLength.value} 個字` : undefined
  const raw = price.value.trim()
  errors.price = raw === '' ? '請輸入價格，免費課程填 0' : !/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)) ? '價格請填 0 以上的整數，不要有小數點或逗號' : undefined
  return !errors.name && !errors.price
}

async function submit() {
  if (saving.value) return
  if (!validate()) {
    // 焦點移到第一個有錯的欄位
    ;(errors.name ? nameInput : priceInput).value?.focus()
    return
  }
  saving.value = true
  failure.value = null
  const input = { name: name.value.trim(), price: Number(price.value.trim()), isPublished: isPublished.value }
  try {
    const saved = props.course ? await api.updateCourse(props.course.id, input) : await api.createCourse(input)
    emit('saved', saved, props.course === null)
  } catch (e) {
    failure.value = errorMessage(e, '儲存失敗，請再試一次')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BaseDialog variant="modal" :open="open" :label="isEdit ? '編輯課程' : '新增課程'" @close="emit('close')">
    <header class="dialog__head">
      <h2 class="dialog__title">{{ isEdit ? '編輯課程' : '新增課程' }}</h2>
      <div class="dialog__tools">
        <button type="button" class="icon-btn" aria-label="關閉" @click="emit('close')">
          <SvgIcon name="close" />
        </button>
      </div>
    </header>

    <form id="course-form" class="dialog__body form" novalidate @submit.prevent="submit">
      <div class="field">
        <label class="field__label" for="course-name">課程名稱</label>
        <input
          id="course-name"
          ref="nameInput"
          v-model="name"
          class="input"
          type="text"
          autocomplete="off"
          :aria-invalid="errors.name ? 'true' : undefined"
          aria-describedby="course-name-help"
        >
        <p v-if="errors.name" id="course-name-help" class="field__error">
          <SvgIcon name="alert" />
          {{ errors.name }}
        </p>
        <p v-else id="course-name-help" class="field__hint num">{{ nameLength }} / {{ NAME_MAX }} 個字</p>
      </div>

      <div class="field">
        <label class="field__label" for="course-price">價格</label>
        <div class="input-group">
          <span class="input-group__prefix" aria-hidden="true">NT$</span>
          <input
            id="course-price"
            ref="priceInput"
            v-model="price"
            class="input num"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :aria-invalid="errors.price ? 'true' : undefined"
            aria-describedby="course-price-help"
          >
        </div>
        <p v-if="errors.price" id="course-price-help" class="field__error">
          <SvgIcon name="alert" />
          {{ errors.price }}
        </p>
        <p v-else id="course-price-help" class="field__hint">
          {{ isEdit ? '改價格只影響之後的訂單，既有訂單的金額不變。' : '新台幣整數，免費課程填 0。' }}
        </p>
      </div>

      <label class="switch">
        <span class="switch__text">
          <span class="field__label">上架</span>
          <span class="field__hint">{{ isPublished ? '課程會公開販售。' : '課程先不公開，之後可以再上架。' }}</span>
        </span>
        <input v-model="isPublished" class="switch__input" type="checkbox" role="switch">
      </label>

      <p v-if="failure" class="notice" role="alert">
        <SvgIcon name="alert" />
        {{ failure }}
      </p>
    </form>

    <footer class="dialog__foot">
      <div class="dialog__actions dialog__actions--end">
        <button type="button" class="btn btn--secondary" :disabled="saving" @click="emit('close')">取消</button>
        <button type="submit" form="course-form" class="btn btn--primary" :disabled="saving">
          <span v-if="saving" class="spinner" aria-hidden="true" />
          {{ isEdit ? '儲存變更' : '新增課程' }}
        </button>
      </div>
    </footer>
  </BaseDialog>
</template>
