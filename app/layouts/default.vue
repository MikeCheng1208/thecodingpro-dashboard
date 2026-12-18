<script setup lang="ts">
const route = useRoute()
const api = useApi()
const { session, clearSession, setIdentity } = useAuth()
const toast = useToast()

const nav = computed(() => visibleSections(session.value))
const isCurrent = (to: string) => sectionOf(route.path)?.to === to

const title = computed(() => (route.meta.title as string | undefined) ?? '')
const subtitle = computed(() => (route.meta.subtitle as string | undefined) ?? '')

// 權限一變，頁面整個重畫：舊資料可能少了欄位，或多了現在不該看到的欄位
const accessKey = computed(() => {
  const identity = session.value
  return identity ? `${identity.role}:${identity.level?.id ?? ''}:${identity.permissions.join()}` : ''
})

// 換等級、改等級的權限都是下一個請求就生效，所以打開或切回這個分頁時問一次最新的權限
async function syncIdentity() {
  if (!session.value) return
  try {
    setIdentity(await api.me())
  } catch {
    // 401 已經在 useApi 統一處理；其他錯誤就沿用手上的權限
  }
}

function onVisible() {
  if (document.visibilityState === 'visible') syncIdentity()
}

onMounted(() => {
  syncIdentity()
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))

// 權限被收回後，如果人還停在不能看的頁面，帶去他看得到的第一頁
watch(accessKey, () => {
  const identity = session.value
  if (identity && !canVisit(identity, route.path)) navigateTo(homePath(identity), { replace: true })
})

const passwordOpen = ref(false)

async function logout() {
  clearSession()
  await navigateTo('/login')
  toast.show('已登出')
}
</script>

<template>
  <div class="shell">
    <aside class="side">
      <NuxtLink :to="homePath(session)" class="brand" aria-label="TheCodingPro 課程後台">
        <span class="brand__mark" aria-hidden="true">T</span>
        <span class="brand__name">TheCodingPro <span class="brand__sub">後台</span></span>
      </NuxtLink>
      <div class="side__group">
        <p class="side__heading">管理</p>
        <nav class="side__nav" aria-label="主選單">
          <NuxtLink
            v-for="item in nav"
            :key="item.to"
            :to="item.to"
            class="side__link"
            :title="item.label"
            :aria-current="isCurrent(item.to) ? 'page' : undefined"
          >
            <SvgIcon :name="item.icon" />
            <span class="side__label">{{ item.label }}</span>
          </NuxtLink>
        </nav>
      </div>
      <div v-if="session" class="side__foot">
        <span class="avatar" aria-hidden="true">{{ session.name.charAt(0) }}</span>
        <p class="side__who">
          <span class="truncate">{{ session.name }}</span>
          <span class="truncate">{{ roleLabel(session) }}</span>
        </p>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <div class="topbar__heading">
          <h1 class="topbar__title">{{ title }}</h1>
          <p v-if="subtitle" class="topbar__sub truncate">{{ subtitle }}</p>
        </div>
        <div v-if="session" class="topbar__account">
          <p class="topbar__name">
            {{ session.name }}
            <span class="role-chip" :class="{ 'role-chip--owner': session.role === 'owner' }">{{ roleLabel(session) }}</span>
          </p>
          <!-- 擁有者的密碼設定在後端的環境變數，後台不能改 -->
          <button
            v-if="session.role === 'admin'"
            type="button"
            class="btn btn--secondary btn--sm"
            aria-label="修改密碼"
            title="修改密碼"
            @click="passwordOpen = true"
          >
            <SvgIcon name="key" />
            <span class="hide-sm">修改密碼</span>
          </button>
          <button type="button" class="btn btn--secondary btn--sm" @click="logout">
            <SvgIcon name="logout" />
            登出
          </button>
        </div>
      </header>
      <main :key="accessKey" class="page">
        <slot />
      </main>
    </div>

    <nav v-if="nav.length > 0" class="tabbar" aria-label="主選單">
      <NuxtLink v-for="item in nav" :key="item.to" :to="item.to" class="tabbar__link" :aria-current="isCurrent(item.to) ? 'page' : undefined">
        <SvgIcon :name="item.icon" />
        {{ item.label }}
      </NuxtLink>
    </nav>

    <PasswordModal :open="passwordOpen" @close="passwordOpen = false" />
  </div>
</template>
