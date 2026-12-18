<script setup lang="ts">
import { ApiError } from '~/types/api'

// 管理員改自己的密碼。成功後後端會讓舊 token 失效，所以要換上回傳的新 token
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const api = useApi()
const toast = useToast()
const { setToken } = useAuth()

const current = ref('')
const next = ref('')
const errors = reactive<{ current?: string; next?: string }>({})
const failure = ref<string | null>(null)
const saving = ref(false)

const currentField = ref<{ focus: () => void }>()
const nextField = ref<{ focus: () => void }>()

watch(
  () => props.open,
  (open) => {
    if (!open) return
    current.value = next.value = ''
    errors.current = errors.next = undefined
    failure.value = null
    nextTick(() => currentField.value?.focus())
  },
)

watch(current, () => (errors.current = undefined))
watch(next, () => (errors.next = undefined))

function validate() {
  errors.current = current.value === '' ? '請輸入目前的密碼' : undefined
  errors.next = passwordError(next.value, '請輸入新密碼') ?? (next.value === current.value ? '新密碼不能跟目前的密碼一樣' : undefined)
  return !errors.current && !errors.next
}

async function submit() {
  if (saving.value) return
  if (!validate()) {
    ;(errors.current ? currentField : nextField).value?.focus()
    return
  }
  saving.value = true
  failure.value = null
  try {
    const { token } = await api.changePassword(current.value, next.value)
    setToken(token)
    emit('close')
    toast.show('密碼已經更新，其他裝置需要重新登入')
  } catch (e) {
    if (e instanceof ApiError && e.code === 'INVALID_CREDENTIALS') {
      errors.current = '目前的密碼不正確'
      currentField.value?.focus()
    } else {
      failure.value = errorMessage(e, '密碼更新失敗，請再試一次')
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BaseDialog variant="modal" :open="open" label="修改密碼" @close="emit('close')">
    <header class="dialog__head">
      <h2 class="dialog__title">修改密碼</h2>
      <div class="dialog__tools">
        <button type="button" class="icon-btn" aria-label="關閉" @click="emit('close')">
          <SvgIcon name="close" />
        </button>
      </div>
    </header>

    <form id="password-form" class="dialog__body form" novalidate @submit.prevent="submit">
      <PasswordField id="password-current" ref="currentField" v-model="current" label="目前的密碼" autocomplete="current-password" :error="errors.current" />
      <PasswordField
        id="password-next"
        ref="nextField"
        v-model="next"
        label="新密碼"
        :error="errors.next"
        hint="8 到 72 個字元。改完之後，其他裝置上的登入會失效。"
      />
      <p v-if="failure" class="notice" role="alert">
        <SvgIcon name="alert" />
        {{ failure }}
      </p>
    </form>

    <footer class="dialog__foot">
      <div class="dialog__actions dialog__actions--end">
        <button type="button" class="btn btn--secondary" :disabled="saving" @click="emit('close')">取消</button>
        <button type="submit" form="password-form" class="btn btn--primary" :disabled="saving">
          <span v-if="saving" class="spinner" aria-hidden="true" />
          更新密碼
        </button>
      </div>
    </footer>
  </BaseDialog>
</template>
