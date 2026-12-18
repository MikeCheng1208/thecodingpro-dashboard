import { createHttpApi } from '~/api/http'
import { createMockApi } from '~/mocks/server'
import { ApiError } from '~/types/api'
import type { AdminApi } from '~/types/api'

let client: AdminApi | null = null

/** 有沒有設定後端網址；沒有的話整站跑假資料 */
export function useIsMockApi() {
  return !useRuntimeConfig().public.apiBase
}

/**
 * API 的入口，頁面只透過它拿資料。
 * 有設定 NUXT_PUBLIC_API_BASE 就打真正的後端，沒有就用 app/mocks 的假資料。
 */
export function useApi(): AdminApi {
  const { session, clearSession, setIdentity } = useAuth()
  const toast = useToast()
  const router = useRouter()

  const apiBase = useRuntimeConfig().public.apiBase
  const getToken = () => session.value?.token ?? null
  client ??= apiBase ? createHttpApi(apiBase, getToken) : createMockApi(getToken)
  const api = client

  async function expire() {
    // 同時有好幾個請求一起 401 時，只處理第一個
    if (!session.value) return
    const redirect = router.currentRoute.value.fullPath
    clearSession()
    toast.show('登入已失效，請重新登入', 'error')
    await router.replace({ path: '/login', query: { redirect } })
  }

  /**
   * 兩種錯誤統一在這裡處理，頁面不用各自判斷：
   * - 401：token 過期、被拔除、密碼被改過 → 登出並帶回登入頁
   * - 403：權限在登入後被改掉了 → 重新問一次自己的權限，畫面跟著更新
   */
  const guard = <A extends unknown[], R>(call: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R> => {
      try {
        return await call(...args)
      } catch (error) {
        if (error instanceof ApiError && error.status === 401 && error.code !== 'INVALID_CREDENTIALS') {
          await expire()
        } else if (error instanceof ApiError && error.status === 403 && session.value) {
          try {
            if (setIdentity(await api.me())) toast.show('你的權限有變動，畫面已經更新', 'error')
          } catch (inner) {
            if (inner instanceof ApiError && inner.status === 401) await expire()
          }
        }
        throw error
      }
    }

  return {
    login: api.login,
    me: guard(api.me),
    changePassword: guard(api.changePassword),
    listOrders: guard(api.listOrders),
    getOrderSummary: guard(api.getOrderSummary),
    updateOrderStatus: guard(api.updateOrderStatus),
    listMembers: guard(api.listMembers),
    createMember: guard(api.createMember),
    deleteMember: guard(api.deleteMember),
    listCourses: guard(api.listCourses),
    createCourse: guard(api.createCourse),
    updateCourse: guard(api.updateCourse),
    listPermissions: guard(api.listPermissions),
    listAdminLevels: guard(api.listAdminLevels),
    createAdminLevel: guard(api.createAdminLevel),
    updateAdminLevel: guard(api.updateAdminLevel),
    deleteAdminLevel: guard(api.deleteAdminLevel),
    listAdmins: guard(api.listAdmins),
    createAdmin: guard(api.createAdmin),
    updateAdmin: guard(api.updateAdmin),
    removeAdmin: guard(api.removeAdmin),
  }
}

/** 把任何例外轉成可以直接顯示給管理者看的一句話 */
export function errorMessage(error: unknown, fallback = '發生錯誤，請稍後再試') {
  return error instanceof ApiError ? error.message : fallback
}
