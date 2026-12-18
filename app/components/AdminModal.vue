<script setup lang="ts">
import { ApiError } from '~/types/api'
import type { Admin, AdminLevel, Member } from '~/types/api'

/**
 * 指派管理員與管理既有管理員共用的彈窗。
 * - 給 admin：換等級、重設密碼、拔除
 * - 不給 admin：指派新的管理員；給 member 的話會員已經選好，不給就先搜尋
 */
const props = defineProps<{ open: boolean; admin?: Admin | null; member?: Member | null }>()
const emit = defineEmits<{ close: []; changed: [] }>()

const api = useApi()
const toast = useToast()

type Person = { id: number; name: string; email?: string }

// 開啟時把模式定下來，彈窗淡出時內容才不會跳
const editing = shallowRef<Admin | null>(null)
const picked = shallowRef<Person | null>(null)
const pickerLocked = ref(false)

const levels = shallowRef<AdminLevel[] | null>(null)
const levelsError = ref<string | null>(null)
const levelId = ref<number | null>(null)

const password = ref('')
const resetting = ref(false)
const errors = reactive<{ member?: string; level?: string; password?: string }>({})
const failure = ref<string | null>(null)
const saving = ref(false)
const confirmingRemove = ref(false)

// 密碼只有設定的當下看得到，所以成功後停在這一步讓擁有者抄給對方
const done = shallowRef<{ name: string; email?: string; password: string; title: string } | null>(null)

const passwordField = ref<{ focus: () => void }>()
const searchInput = ref<HTMLInputElement>()

// ----- 搜尋會員 -----
const keyword = ref('')
const candidates = shallowRef<Member[]>([])
const searching = ref(false)
const searchError = ref<string | null>(null)
let searchId = 0
let searchTimer: ReturnType<typeof setTimeout> | undefined

async function search() {
  const id = ++searchId
  searching.value = true
  searchError.value = null
  try {
    const result = await api.listMembers({ q: keyword.value.trim() || undefined })
    if (id === searchId) candidates.value = result.data.slice(0, 6)
  } catch (e) {
    if (id === searchId) searchError.value = errorMessage(e, '會員載入失敗，請再試一次')
  } finally {
    if (id === searchId) searching.value = false
  }
}

watch(keyword, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(search, 250)
})
onBeforeUnmount(() => clearTimeout(searchTimer))

function pick(member: Member) {
  picked.value = member
  errors.member = undefined
}

function unpick() {
  picked.value = null
  nextTick(() => searchInput.value?.focus())
}

async function loadLevels() {
  levelsError.value = null
  try {
    levels.value = await api.listAdminLevels()
  } catch (e) {
    levelsError.value = errorMessage(e, '等級載入失敗，請再試一次')
  }
}

watch(
  () => props.open,
  (open) => {
    if (!open) return
    editing.value = props.admin ?? null
    picked.value = props.admin ? { id: props.admin.memberId, name: props.admin.name, email: props.admin.email } : (props.member ?? null)
    pickerLocked.value = picked.value !== null
    levelId.value = props.admin?.level.id ?? null
    password.value = ''
    resetting.value = false
    errors.member = errors.level = errors.password = undefined
    failure.value = null
    confirmingRemove.value = false
    done.value = null
    keyword.value = ''
    candidates.value = []
    loadLevels()
    if (!picked.value) {
      search()
      nextTick(() => searchInput.value?.focus())
    }
  },
)

// 開始改密碼就把舊的錯誤訊息收起來
watch(password, () => (errors.password = undefined))

const needsPassword = computed(() => editing.value === null || resetting.value)
const title = computed(() => (editing.value ? '管理員設定' : '新增管理員'))
const levelName = (id: number | null) => levels.value?.find((level) => level.id === id)?.name ?? ''

function validate() {
  errors.member = picked.value ? undefined : '請先選一位會員'
  errors.level = levelId.value === null ? '請選一個等級' : undefined
  errors.password = needsPassword.value ? passwordError(password.value, editing.value ? '請輸入新密碼' : '請設定初始密碼') : undefined
  return !errors.member && !errors.level && !errors.password
}

async function submit() {
  if (saving.value) return
  if (!validate()) {
    if (errors.member) searchInput.value?.focus()
    else if (!errors.level) passwordField.value?.focus()
    return
  }
  const person = picked.value!
  const nextLevel = levelId.value!
  const admin = editing.value

  // 沒有任何改動就直接關掉，不打 API
  const levelChanged = admin !== null && nextLevel !== admin.level.id
  if (admin && !levelChanged && !resetting.value) {
    emit('close')
    return
  }

  saving.value = true
  failure.value = null
  try {
    if (admin) {
      await api.updateAdmin(admin.memberId, {
        ...(levelChanged ? { levelId: nextLevel } : {}),
        ...(resetting.value ? { password: password.value } : {}),
      })
      emit('changed')
      if (resetting.value) {
        done.value = { name: person.name, email: person.email, password: password.value, title: `已重設 ${person.name} 的密碼` }
      } else {
        toast.show(`已把 ${person.name} 換到「${levelName(nextLevel)}」`)
        emit('close')
      }
    } else {
      const created = await api.createAdmin({ memberId: person.id, levelId: nextLevel, password: password.value })
      emit('changed')
      done.value = { name: created.name, email: created.email, password: password.value, title: `已把 ${created.name} 指派為「${created.level.name}」` }
    }
  } catch (e) {
    if (e instanceof ApiError && e.code === 'ALREADY_ADMIN') {
      errors.member = `${person.name} 已經是管理員了，請到管理員列表修改。`
      if (!pickerLocked.value) picked.value = null
    } else {
      failure.value = errorMessage(e, '儲存失敗，請再試一次')
    }
  } finally {
    saving.value = false
  }
}

async function remove() {
  const admin = editing.value
  if (!admin || saving.value) return
  saving.value = true
  failure.value = null
  try {
    await api.removeAdmin(admin.memberId)
    emit('changed')
    toast.show(`已拔除 ${admin.name} 的管理員身分`)
    emit('close')
  } catch (e) {
    failure.value = errorMessage(e, '拔除失敗，請再試一次')
    confirmingRemove.value = false
  } finally {
    saving.value = false
  }
}

async function copyCredentials() {
  const info = done.value
  if (!info) return
  const lines = [info.email ? `Email：${info.email}` : null, `密碼：${info.password}`].filter(Boolean)
  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    toast.show('已複製登入資訊')
  } catch {
    toast.show('複製失敗，請手動選取文字', 'error')
  }
}
</script>

<template>
  <BaseDialog variant="modal" :open="open" :label="title" @close="emit('close')">
    <header class="dialog__head">
      <h2 class="dialog__title">{{ done ? '請把登入資訊轉告對方' : title }}</h2>
      <div class="dialog__tools">
        <button type="button" class="icon-btn" aria-label="關閉" @click="emit('close')">
          <SvgIcon name="close" />
        </button>
      </div>
    </header>

    <!-- 成功後：顯示這一次設定的密碼 -->
    <template v-if="done">
      <div class="dialog__body">
        <div class="done">
          <span class="done__icon" aria-hidden="true"><SvgIcon name="check" /></span>
          <p class="done__title">{{ done.title }}</p>
          <p class="muted">系統不會寄信通知，請自己把下面的登入資訊交給 {{ done.name }}。</p>
        </div>
        <dl class="facts">
          <div v-if="done.email" class="facts__row">
            <dt>Email</dt>
            <dd>
              <span class="truncate">{{ done.email }}</span>
              <CopyButton :text="done.email" label="複製 Email" />
            </dd>
          </div>
          <div class="facts__row">
            <dt>密碼</dt>
            <dd>
              <span class="mono truncate">{{ done.password }}</span>
              <CopyButton :text="done.password" label="複製密碼" />
            </dd>
          </div>
        </dl>
        <p class="dialog__note">
          <SvgIcon name="alert" />
          密碼只在這裡顯示這一次，關掉之後就查不到了。對方登入後可以自己改密碼。
        </p>
      </div>
      <footer class="dialog__foot">
        <div class="dialog__actions dialog__actions--end">
          <button type="button" class="btn btn--secondary" @click="copyCredentials">
            <SvgIcon name="copy" />
            複製登入資訊
          </button>
          <button type="button" class="btn btn--primary" @click="emit('close')">完成</button>
        </div>
      </footer>
    </template>

    <template v-else>
      <form id="admin-form" class="dialog__body form" novalidate @submit.prevent="submit">
        <!-- 會員 -->
        <div class="field">
          <template v-if="picked">
            <p class="field__label">{{ editing ? '管理員' : '會員' }}</p>
            <div class="picked">
              <AppAvatar :name="picked.name" :seed="picked.id" />
              <div class="cell-stack">
                <span class="truncate">{{ picked.name }}</span>
                <span v-if="picked.email" class="cell-sub truncate">{{ picked.email }}</span>
              </div>
              <button v-if="!pickerLocked" type="button" class="link" @click="unpick">換一位</button>
            </div>
          </template>

          <template v-else>
            <label class="field__label" for="admin-member">會員</label>
            <div class="search">
              <SvgIcon name="search" class="search__icon" />
              <input
                id="admin-member"
                ref="searchInput"
                v-model="keyword"
                class="input"
                type="search"
                placeholder="搜尋姓名或 Email"
                autocomplete="off"
                spellcheck="false"
                :aria-invalid="errors.member ? 'true' : undefined"
                aria-describedby="admin-member-help"
              >
            </div>
            <ul v-if="candidates.length > 0" class="pick-list" :aria-busy="searching">
              <li v-for="candidate in candidates" :key="candidate.id">
                <button type="button" class="pick-list__item" :disabled="Boolean(candidate.admin)" @click="pick(candidate)">
                  <AppAvatar :name="candidate.name" :seed="candidate.id" size="sm" />
                  <span class="cell-stack">
                    <span class="truncate">{{ candidate.name }}</span>
                    <span v-if="candidate.email" class="cell-sub truncate">{{ candidate.email }}</span>
                  </span>
                  <span v-if="candidate.admin" class="role-chip">已是{{ candidate.admin.levelName }}</span>
                </button>
              </li>
            </ul>
            <p v-else-if="searchError" class="field__error">
              <SvgIcon name="alert" />
              {{ searchError }}
            </p>
            <p v-else-if="!searching" class="field__hint">找不到符合的會員，換個姓名或 Email 試試。</p>
          </template>

          <p v-if="errors.member" id="admin-member-help" class="field__error">
            <SvgIcon name="alert" />
            {{ errors.member }}
          </p>
          <p v-else-if="!picked" id="admin-member-help" class="field__hint">管理員是從會員裡指派的，對方之後用自己的 Email 登入後台。</p>
        </div>

        <!-- 等級 -->
        <fieldset class="field">
          <legend class="field__label">等級</legend>
          <p v-if="levelsError" class="notice" role="alert">
            <SvgIcon name="alert" />
            <span>{{ levelsError }} <button type="button" class="link" @click="loadLevels">重新載入</button></span>
          </p>
          <div v-else-if="levels === null" class="choice-list" aria-hidden="true">
            <span v-for="row in 3" :key="row" class="skeleton" style="height: 52px" />
          </div>
          <p v-else-if="levels.length === 0" class="notice notice--info">
            <SvgIcon name="alert" />
            <span>
              還沒有任何等級。等級決定管理員能看什麼、能做什麼，要先建立才能指派。
              <NuxtLink class="link" to="/admins/levels" @click="emit('close')">去建立等級</NuxtLink>
            </span>
          </p>
          <div v-else class="choice-list">
            <label v-for="level in levels" :key="level.id" class="choice">
              <input v-model="levelId" class="choice__input" type="radio" name="admin-level" :value="level.id" @change="errors.level = undefined">
              <span class="choice__text">
                <strong>{{ level.name }}</strong>
                <span>{{ level.description || '沒有說明' }}</span>
              </span>
              <span class="choice__meta num">{{ level.permissions.length }} 項權限</span>
            </label>
          </div>
          <p v-if="errors.level" class="field__error">
            <SvgIcon name="alert" />
            {{ errors.level }}
          </p>
        </fieldset>

        <!-- 密碼 -->
        <label v-if="editing" class="switch">
          <span class="switch__text">
            <span class="field__label">重設密碼</span>
            <span class="field__hint">{{ resetting ? '儲存後，對方目前的登入會立刻失效。' : '對方忘記密碼時，可以在這裡幫他設一組新的。' }}</span>
          </span>
          <input v-model="resetting" class="switch__input" type="checkbox" role="switch">
        </label>

        <PasswordField
          v-if="needsPassword"
          id="admin-password"
          ref="passwordField"
          v-model="password"
          :label="editing ? '新密碼' : '初始密碼'"
          :error="errors.password"
          hint="8 到 72 個字元。系統不會寄信，儲存後要自己轉告對方。"
          generator
        />

        <p v-if="failure" class="notice" role="alert">
          <SvgIcon name="alert" />
          {{ failure }}
        </p>
      </form>

      <footer class="dialog__foot">
        <template v-if="confirmingRemove && editing">
          <div class="confirm">
            <p class="confirm__title">確定拔除 {{ editing.name }} 的管理員身分？</p>
            <p class="muted">對方會立刻被登出，不能再進後台。會員資料與訂單都會留著，之後可以重新指派。</p>
          </div>
          <div class="dialog__actions dialog__actions--fill">
            <button type="button" class="btn btn--secondary" :disabled="saving" @click="confirmingRemove = false">先不要</button>
            <button type="button" class="btn btn--danger-solid" :disabled="saving" @click="remove">
              <span v-if="saving" class="spinner" aria-hidden="true" />
              確定拔除
            </button>
          </div>
        </template>

        <div v-else class="dialog__actions dialog__actions--split">
          <button v-if="editing" type="button" class="btn btn--danger" :disabled="saving" @click="confirmingRemove = true">
            <SvgIcon name="trash" />
            拔除管理員
          </button>
          <span class="dialog__spacer" />
          <button type="button" class="btn btn--secondary" :disabled="saving" @click="emit('close')">取消</button>
          <button type="submit" form="admin-form" class="btn btn--primary" :disabled="saving || levels?.length === 0">
            <span v-if="saving" class="spinner" aria-hidden="true" />
            {{ editing ? '儲存變更' : '指派為管理員' }}
          </button>
        </div>
      </footer>
    </template>
  </BaseDialog>
</template>
