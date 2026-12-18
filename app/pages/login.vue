<script setup lang="ts">
import { MOCK_ACCOUNTS } from '~/mocks/server'

definePageMeta({ layout: false })
useHead({ title: '登入' })

const api = useApi()
const route = useRoute()
const { setSession } = useAuth()
const isMock = useIsMockApi()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const errors = reactive<{ email?: string; password?: string }>({})
const failure = ref<string | null>(null)
const submitting = ref(false)

const POINTS = [
  { icon: 'orders', tone: 'blue', title: '訂單', text: '查看付款狀態，把未付款的訂單改成已付款或已取消' },
  { icon: 'members', tone: 'teal', title: '會員', text: '查看每位會員的訂單數與累計消費' },
  { icon: 'courses', tone: 'coral', title: '課程', text: '新增課程，調整價格與上架狀態' },
  { icon: 'shield', tone: 'amber', title: '管理員', text: '把會員指派成管理員，用等級決定他們看得到什麼' },
] as const

const emailInput = ref<HTMLInputElement>()
const passwordInput = ref<HTMLInputElement>()

onMounted(() => emailInput.value?.focus())

function validate() {
  errors.email = email.value.trim() === '' ? '請輸入 Email' : !email.value.includes('@') ? 'Email 需要包含 @' : undefined
  errors.password = password.value === '' ? '請輸入密碼' : undefined
  return !errors.email && !errors.password
}

async function submit() {
  if (submitting.value) return
  failure.value = null
  if (!validate()) {
    ;(errors.email ? emailInput : passwordInput).value?.focus()
    return
  }
  submitting.value = true
  try {
    const session = await api.login(email.value.trim(), password.value)
    setSession(session)
    // 只接受站內路徑，避免被帶去別的網站；沒有權限看的頁面，路由守衛會再帶到看得到的第一頁
    const redirect = typeof route.query.redirect === 'string' && /^\/(?!\/)/.test(route.query.redirect) ? route.query.redirect : homePath(session)
    await navigateTo(redirect, { replace: true })
  } catch (e) {
    failure.value = errorMessage(e, '登入失敗，請稍後再試')
    password.value = ''
    passwordInput.value?.focus()
  } finally {
    submitting.value = false
  }
}

function fillDemo(account: (typeof MOCK_ACCOUNTS)[number]) {
  email.value = account.email
  password.value = account.password
  errors.email = errors.password = undefined
  failure.value = null
}
</script>

<template>
  <div class="login">
    <aside class="login__aside">
      <span class="brand" style="padding: 0">
        <span class="brand__mark" aria-hidden="true">T</span>
        <span>TheCodingPro <span class="brand__sub">後台</span></span>
      </span>
      <div>
        <p class="login__headline">訂單、會員、課程，<br>都在這裡管理。</p>
        <ul class="login__points">
          <li v-for="point in POINTS" :key="point.icon" class="login__point">
            <span class="login__point-icon" :class="`tone--${point.tone}`" aria-hidden="true"><SvgIcon :name="point.icon" /></span>
            <p>
              <strong>{{ point.title }}</strong>
              <span>{{ point.text }}</span>
            </p>
          </li>
        </ul>
      </div>
    </aside>

    <main class="login__body">
      <div class="login__card">
        <div>
          <h1 class="login__title">登入課程後台</h1>
          <p class="login__lead">擁有者與管理員都從這裡登入。</p>
        </div>

        <form class="form" novalidate @submit.prevent="submit">
          <p v-if="failure" class="notice" role="alert">
            <SvgIcon name="alert" />
            {{ failure }}
          </p>

          <div class="field">
            <label class="field__label" for="login-email">Email</label>
            <input
              id="login-email"
              ref="emailInput"
              v-model="email"
              class="input"
              type="email"
              autocomplete="username"
              inputmode="email"
              autocapitalize="off"
              spellcheck="false"
              :aria-invalid="errors.email ? 'true' : undefined"
              :aria-describedby="errors.email ? 'login-email-error' : undefined"
            >
            <p v-if="errors.email" id="login-email-error" class="field__error">
              <SvgIcon name="alert" />
              {{ errors.email }}
            </p>
          </div>

          <div class="field">
            <label class="field__label" for="login-password">密碼</label>
            <div class="input-group">
              <input
                id="login-password"
                ref="passwordInput"
                v-model="password"
                class="input"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                :aria-invalid="errors.password ? 'true' : undefined"
                :aria-describedby="errors.password ? 'login-password-error' : undefined"
              >
              <button
                type="button"
                class="icon-btn input-group__action"
                :aria-label="showPassword ? '隱藏密碼' : '顯示密碼'"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <SvgIcon :name="showPassword ? 'eye-off' : 'eye'" />
              </button>
            </div>
            <p v-if="errors.password" id="login-password-error" class="field__error">
              <SvgIcon name="alert" />
              {{ errors.password }}
            </p>
          </div>

          <button type="submit" class="btn btn--primary btn--block" :disabled="submitting">
            <span v-if="submitting" class="spinner" aria-hidden="true" />
            {{ submitting ? '登入中' : '登入後台' }}
          </button>
        </form>

        <div v-if="isMock" class="login__demo">
          <p>目前是靜態預覽，資料來自假資料，重新整理就會還原。</p>
          <p>點一個身分填入測試帳號，可以看到不同權限的畫面：</p>
          <div class="template-row">
            <button v-for="account in MOCK_ACCOUNTS" :key="account.email" type="button" class="btn btn--secondary btn--sm" @click="fillDemo(account)">
              {{ account.label }}
            </button>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>
