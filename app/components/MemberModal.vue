<script setup lang="ts">
import { ApiError } from '~/types/api'
import type { Member } from '~/types/api'

// 新增會員：只填姓名與 Email，加入時間由後端記為現在
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; saved: [member: Member] }>()

const api = useApi()

const NAME_MAX = 50
const EMAIL_MAX = 254
// 跟後端同一條規則：要有 @、@ 後面要有點、不能有空白
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const name = ref('')
const email = ref('')
const errors = reactive<{ name?: string; email?: string }>({})
const failure = ref<string | null>(null)
const saving = ref(false)

const nameInput = ref<HTMLInputElement>()
const emailInput = ref<HTMLInputElement>()

watch(
  () => props.open,
  (open) => {
    if (!open) return
    name.value = email.value = ''
    errors.name = errors.email = undefined
    failure.value = null
    nextTick(() => nameInput.value?.focus())
  },
)

// 字數用 code point 算，跟後端一致：中文與 emoji 都算一個字
const nameLength = computed(() => [...name.value.trim()].length)

// 開始修改就把那一欄的錯誤訊息收起來
watch(name, () => (errors.name = undefined))
watch(email, () => (errors.email = undefined))

function validate() {
  errors.name = nameLength.value === 0 ? '請輸入姓名' : nameLength.value > NAME_MAX ? `姓名最多 ${NAME_MAX} 個字，現在是 ${nameLength.value} 個字` : undefined
  const value = email.value.trim()
  errors.email =
    value === ''
      ? '請輸入 Email'
      : value.length > EMAIL_MAX
        ? `Email 最多 ${EMAIL_MAX} 個字元`
        : !EMAIL_PATTERN.test(value)
          ? 'Email 格式不正確，請確認有 @ 與網域，例如 name@example.com'
          : undefined
  return !errors.name && !errors.email
}

async function submit() {
  if (saving.value) return
  if (!validate()) {
    ;(errors.name ? nameInput : emailInput).value?.focus()
    return
  }
  saving.value = true
  failure.value = null
  try {
    emit('saved', await api.createMember({ name: name.value.trim(), email: email.value.trim() }))
  } catch (e) {
    if (e instanceof ApiError && e.code === 'EMAIL_TAKEN') {
      errors.email = '已經有會員用這個 Email 了，請換一個，或到列表搜尋這位會員'
      emailInput.value?.focus()
    } else {
      failure.value = errorMessage(e, '新增失敗，請再試一次')
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BaseDialog variant="modal" :open="open" label="新增會員" @close="emit('close')">
    <header class="dialog__head">
      <h2 class="dialog__title">新增會員</h2>
      <div class="dialog__tools">
        <button type="button" class="icon-btn" aria-label="關閉" @click="emit('close')">
          <SvgIcon name="close" />
        </button>
      </div>
    </header>

    <form id="member-form" class="dialog__body form" novalidate @submit.prevent="submit">
      <div class="field">
        <label class="field__label" for="member-name">姓名</label>
        <input
          id="member-name"
          ref="nameInput"
          v-model="name"
          class="input"
          type="text"
          autocomplete="off"
          :aria-invalid="errors.name ? 'true' : undefined"
          aria-describedby="member-name-help"
        >
        <p v-if="errors.name" id="member-name-help" class="field__error">
          <SvgIcon name="alert" />
          {{ errors.name }}
        </p>
        <p v-else id="member-name-help" class="field__hint num">{{ nameLength }} / {{ NAME_MAX }} 個字</p>
      </div>

      <div class="field">
        <label class="field__label" for="member-email">Email</label>
        <input
          id="member-email"
          ref="emailInput"
          v-model="email"
          class="input"
          type="email"
          inputmode="email"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          :aria-invalid="errors.email ? 'true' : undefined"
          aria-describedby="member-email-help"
        >
        <p v-if="errors.email" id="member-email-help" class="field__error">
          <SvgIcon name="alert" />
          {{ errors.email }}
        </p>
        <p v-else id="member-email-help" class="field__hint">每位會員的 Email 不能重複，大小寫視為同一個，儲存時會轉成小寫。</p>
      </div>

      <p v-if="failure" class="notice" role="alert">
        <SvgIcon name="alert" />
        {{ failure }}
      </p>
    </form>

    <footer class="dialog__foot">
      <div class="dialog__actions dialog__actions--end">
        <button type="button" class="btn btn--secondary" :disabled="saving" @click="emit('close')">取消</button>
        <button type="submit" form="member-form" class="btn btn--primary" :disabled="saving">
          <span v-if="saving" class="spinner" aria-hidden="true" />
          新增會員
        </button>
      </div>
    </footer>
  </BaseDialog>
</template>
