<script setup lang="ts">
// 密碼輸入框：可以切換顯示；設定別人的密碼時多一顆「產生」按鈕
const props = defineProps<{
  id: string
  label: string
  error?: string
  hint?: string
  autocomplete?: string
  /** 顯示「產生密碼」按鈕，產生後直接顯示明碼方便抄給對方 */
  generator?: boolean
}>()
const model = defineModel<string>({ required: true })

const visible = ref(false)
const input = ref<HTMLInputElement>()

// 去掉 0 O 1 l I 這些唸給別人聽容易搞混的字
const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function generate() {
  const bytes = crypto.getRandomValues(new Uint32Array(14))
  model.value = Array.from(bytes, (value) => ALPHABET[value % ALPHABET.length]).join('')
  visible.value = true
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="field">
    <label class="field__label" :for="props.id">{{ label }}</label>
    <div class="password-row">
      <div class="input-group">
        <input
          :id="props.id"
          ref="input"
          v-model="model"
          class="input"
          :class="{ mono: visible }"
          :type="visible ? 'text' : 'password'"
          :autocomplete="autocomplete ?? 'new-password'"
          autocapitalize="off"
          spellcheck="false"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="`${props.id}-help`"
        >
        <button
          type="button"
          class="icon-btn input-group__action"
          :aria-label="visible ? '隱藏密碼' : '顯示密碼'"
          :aria-pressed="visible"
          @click="visible = !visible"
        >
          <SvgIcon :name="visible ? 'eye-off' : 'eye'" />
        </button>
      </div>
      <button v-if="generator" type="button" class="btn btn--secondary" @click="generate">
        <SvgIcon name="refresh" />
        產生密碼
      </button>
    </div>
    <p v-if="error" :id="`${props.id}-help`" class="field__error">
      <SvgIcon name="alert" />
      {{ error }}
    </p>
    <p v-else-if="hint" :id="`${props.id}-help`" class="field__hint">{{ hint }}</p>
  </div>
</template>
