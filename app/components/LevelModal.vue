<script setup lang="ts">
import { ApiError } from '~/types/api'
import type { AdminLevel, Permission, PermissionItem } from '~/types/api'

// 新增與編輯等級：名稱、說明，以及這個等級勾選哪些權限
const props = defineProps<{ open: boolean; level: AdminLevel | null; catalog: PermissionItem[] }>()
const emit = defineEmits<{ close: []; saved: [level: AdminLevel, created: boolean]; removed: [level: AdminLevel] }>()

const api = useApi()

const NAME_MAX = 30
const DESCRIPTION_MAX = 200

const name = ref('')
const description = ref('')
const chosen = ref<Set<Permission>>(new Set())
const errors = reactive<{ name?: string; description?: string }>({})
const failure = ref<string | null>(null)
const saving = ref(false)
const confirmingRemove = ref(false)
// 彈窗淡出時內容不要從「編輯」跳成「新增」
const editing = shallowRef<AdminLevel | null>(null)

const nameInput = ref<HTMLInputElement>()
const descriptionInput = ref<HTMLTextAreaElement>()

watch(
  () => props.open,
  (open) => {
    if (!open) return
    editing.value = props.level
    name.value = props.level?.name ?? ''
    description.value = props.level?.description ?? ''
    chosen.value = new Set(props.level?.permissions ?? [])
    errors.name = errors.description = undefined
    failure.value = null
    confirmingRemove.value = false
    nextTick(() => nameInput.value?.focus())
  },
)

const groups = computed(() => groupPermissions(props.catalog))
// 字數用 code point 算，跟後端一致
const nameLength = computed(() => [...name.value.trim()].length)
const descriptionLength = computed(() => [...description.value].length)
const inUse = computed(() => (editing.value?.adminCount ?? 0) > 0)

const lockedReason = (item: PermissionItem) => missingPrerequisite(item, chosen.value, props.catalog)

function toggle(item: PermissionItem, checked: boolean) {
  const next = new Set(chosen.value)
  if (checked) next.add(item.code)
  else next.delete(item.code)
  // 取消一個權限時，靠它才能成立的權限一起取消
  chosen.value = prunePermissions(next, props.catalog)
}

function applyTemplate(template: (typeof LEVEL_TEMPLATES)[number]) {
  if (name.value.trim() === '') name.value = template.name
  if (description.value.trim() === '') description.value = template.description
  chosen.value = prunePermissions(new Set(template.permissions), props.catalog)
  errors.name = undefined
}

function validate() {
  errors.name = nameLength.value === 0 ? '請輸入等級名稱' : nameLength.value > NAME_MAX ? `等級名稱最多 ${NAME_MAX} 個字，現在是 ${nameLength.value} 個字` : undefined
  errors.description = descriptionLength.value > DESCRIPTION_MAX ? `說明最多 ${DESCRIPTION_MAX} 個字，現在是 ${descriptionLength.value} 個字` : undefined
  return !errors.name && !errors.description
}

async function submit() {
  if (saving.value) return
  if (!validate()) {
    ;(errors.name ? nameInput : descriptionInput).value?.focus()
    return
  }
  saving.value = true
  failure.value = null
  // 照後端的順序送，存回來的順序才會一樣
  const input = {
    name: name.value.trim(),
    description: description.value.trim(),
    permissions: props.catalog.map((item) => item.code).filter((code) => chosen.value.has(code)),
  }
  try {
    const target = editing.value
    const saved = target ? await api.updateAdminLevel(target.id, input) : await api.createAdminLevel(input)
    emit('saved', saved, target === null)
  } catch (e) {
    if (e instanceof ApiError && e.code === 'LEVEL_NAME_TAKEN') {
      errors.name = `已經有叫「${input.name}」的等級，請換一個名稱`
      nameInput.value?.focus()
    } else {
      failure.value = errorMessage(e, '儲存失敗，請再試一次')
    }
  } finally {
    saving.value = false
  }
}

async function remove() {
  const target = editing.value
  if (!target || saving.value) return
  saving.value = true
  failure.value = null
  try {
    await api.deleteAdminLevel(target.id)
    emit('removed', target)
  } catch (e) {
    failure.value = errorMessage(e, '刪除失敗，請再試一次')
    confirmingRemove.value = false
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BaseDialog variant="modal" wide :open="open" :label="editing ? '編輯等級' : '新增等級'" @close="emit('close')">
    <header class="dialog__head">
      <h2 class="dialog__title">{{ editing ? '編輯等級' : '新增等級' }}</h2>
      <div class="dialog__tools">
        <button type="button" class="icon-btn" aria-label="關閉" @click="emit('close')">
          <SvgIcon name="close" />
        </button>
      </div>
    </header>

    <form id="level-form" class="dialog__body form" novalidate @submit.prevent="submit">
      <div v-if="!editing" class="field">
        <p class="field__label">從範本開始</p>
        <div class="template-row">
          <button v-for="template in LEVEL_TEMPLATES" :key="template.name" type="button" class="btn btn--secondary btn--sm" :title="template.description" @click="applyTemplate(template)">
            {{ template.name }}
          </button>
        </div>
        <p class="field__hint">點一個範本會幫你勾好常用的權限，之後可以再調整。</p>
      </div>

      <div class="field">
        <label class="field__label" for="level-name">等級名稱</label>
        <input
          id="level-name"
          ref="nameInput"
          v-model="name"
          class="input"
          type="text"
          autocomplete="off"
          :aria-invalid="errors.name ? 'true' : undefined"
          aria-describedby="level-name-help"
        >
        <p v-if="errors.name" id="level-name-help" class="field__error">
          <SvgIcon name="alert" />
          {{ errors.name }}
        </p>
        <p v-else id="level-name-help" class="field__hint num">{{ nameLength }} / {{ NAME_MAX }} 個字</p>
      </div>

      <div class="field">
        <label class="field__label" for="level-description">說明<span class="field__optional">選填</span></label>
        <textarea
          id="level-description"
          ref="descriptionInput"
          v-model="description"
          class="input input--area"
          rows="2"
          :aria-invalid="errors.description ? 'true' : undefined"
          aria-describedby="level-description-help"
        />
        <p v-if="errors.description" id="level-description-help" class="field__error">
          <SvgIcon name="alert" />
          {{ errors.description }}
        </p>
        <p v-else id="level-description-help" class="field__hint num">這個等級是給誰用的。{{ descriptionLength }} / {{ DESCRIPTION_MAX }} 個字</p>
      </div>

      <div class="field">
        <p class="field__label">
          權限
          <span class="field__optional num">已勾選 {{ chosen.size }} / {{ catalog.length }} 項</span>
        </p>
        <div class="perm-groups">
          <fieldset v-for="group in groups" :key="group.name" class="perm-group">
            <legend class="perm-group__title">{{ group.name }}</legend>
            <label v-for="item in group.items" :key="item.code" class="perm" :class="{ 'is-locked': lockedReason(item) !== null }">
              <input
                class="check"
                type="checkbox"
                :checked="chosen.has(item.code)"
                :disabled="lockedReason(item) !== null"
                :aria-describedby="`perm-${item.code}-help`"
                @change="toggle(item, ($event.target as HTMLInputElement).checked)"
              >
              <span class="perm__text">
                <strong>{{ item.label }}</strong>
                <span :id="`perm-${item.code}-help`">
                  <template v-if="lockedReason(item)">
                    <SvgIcon name="lock" />
                    {{ lockedReason(item) }}
                  </template>
                  <template v-else>{{ PERMISSION_DETAIL[item.code] }}</template>
                </span>
              </span>
            </label>
          </fieldset>
        </div>
        <p v-if="chosen.size === 0" class="field__hint">一項都不勾的話，這個等級的管理員登入後看不到任何內容。</p>
      </div>

      <p v-if="failure" class="notice" role="alert">
        <SvgIcon name="alert" />
        {{ failure }}
      </p>
    </form>

    <footer class="dialog__foot">
      <template v-if="confirmingRemove && editing">
        <div class="confirm">
          <p class="confirm__title">確定刪除等級「{{ editing.name }}」？</p>
          <p class="muted">刪除之後不能復原。目前沒有管理員在用這個等級，不會影響任何人。</p>
        </div>
        <div class="dialog__actions dialog__actions--fill">
          <button type="button" class="btn btn--secondary" :disabled="saving" @click="confirmingRemove = false">先不要</button>
          <button type="button" class="btn btn--danger-solid" :disabled="saving" @click="remove">
            <span v-if="saving" class="spinner" aria-hidden="true" />
            確定刪除
          </button>
        </div>
      </template>

      <template v-else>
        <p v-if="inUse && editing" class="dialog__note">
          <SvgIcon name="alert" />
          有 {{ editing.adminCount }} 位管理員在用這個等級：儲存後他們下一次操作就會套用新的權限，而且要先把他們換到別的等級或拔除，才能刪除這個等級。
        </p>
        <div class="dialog__actions dialog__actions--split">
          <button v-if="editing" type="button" class="btn btn--danger" :disabled="saving || inUse" @click="confirmingRemove = true">
            <SvgIcon name="trash" />
            刪除等級
          </button>
          <span class="dialog__spacer" />
          <button type="button" class="btn btn--secondary" :disabled="saving" @click="emit('close')">取消</button>
          <button type="submit" form="level-form" class="btn btn--primary" :disabled="saving">
            <span v-if="saving" class="spinner" aria-hidden="true" />
            {{ editing ? '儲存變更' : '新增等級' }}
          </button>
        </div>
      </template>
    </footer>
  </BaseDialog>
</template>
