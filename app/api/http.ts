// 打真正後端的 AdminApi 實作；錯誤一律轉成 ApiError，頁面不用知道底層是 fetch
import { ApiError } from '~/types/api'
import type {
  Admin,
  AdminApi,
  AdminLevel,
  Course,
  Identity,
  Member,
  Order,
  OrderList,
  OrderSummary,
  Paginated,
  PermissionItem,
  Session,
} from '~/types/api'

type Query = Record<string, string | number | undefined>

interface RequestOptions {
  query?: Query
  body?: unknown
  /** 登入以外的 API 都要帶 token */
  auth?: boolean
}

export function createHttpApi(baseUrl: string, getToken: () => string | null): AdminApi {
  const base = baseUrl.replace(/\/+$/, '')

  async function request<T>(method: string, path: string, { query, body, auth = true }: RequestOptions = {}): Promise<T> {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== '') params.set(key, String(value))
    }
    const url = `${base}${path}${params.size > 0 ? `?${params}` : ''}`

    const headers: Record<string, string> = {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (auth) {
      const token = getToken()
      if (!token) throw new ApiError(401, 'UNAUTHORIZED', '尚未登入')
      headers.Authorization = `Bearer ${token}`
    }

    let response: Response
    try {
      response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', '連不上伺服器，請確認網路後再試一次')
    }

    // 刪除成功是 204，沒有內容
    if (response.status === 204) return undefined as T

    const data = await response.json().catch(() => null)
    if (!response.ok) {
      // 後端的錯誤格式是 { error: { code, message } }
      const error = (data as { error?: { code?: string; message?: string } } | null)?.error
      throw new ApiError(response.status, error?.code ?? 'HTTP_ERROR', error?.message ?? `伺服器回應 ${response.status}，請稍後再試`)
    }
    return data as T
  }

  const unwrap = <T>(result: Promise<{ data: T }>) => result.then((body) => body.data)

  return {
    login: (email, password) => request<Session>('POST', '/api/auth/login', { body: { email, password }, auth: false }),
    me: () => request<Identity>('GET', '/api/auth/me'),
    changePassword: (currentPassword, newPassword) =>
      request<{ token: string }>('PUT', '/api/auth/password', { body: { currentPassword, newPassword } }),

    listOrders: (query = {}) => request<OrderList>('GET', '/api/orders', { query: { ...query } }),
    getOrderSummary: () => request<OrderSummary>('GET', '/api/orders/summary'),
    updateOrderStatus: (id, status) => request<Order>('PATCH', `/api/orders/${id}`, { body: { status } }),
    listMembers: (query = {}) => request<Paginated<Member>>('GET', '/api/members', { query: { ...query } }),
    createMember: (input) => request<Member>('POST', '/api/members', { body: input }),
    deleteMember: (id) => request<void>('DELETE', `/api/members/${id}`),
    listCourses: (page) => request<Paginated<Course>>('GET', '/api/courses', { query: { page } }),
    createCourse: (input) => request<Course>('POST', '/api/courses', { body: input }),
    updateCourse: (id, input) => request<Course>('PUT', `/api/courses/${id}`, { body: input }),

    listPermissions: () => unwrap(request<{ data: PermissionItem[] }>('GET', '/api/permissions')),
    listAdminLevels: () => unwrap(request<{ data: AdminLevel[] }>('GET', '/api/admin-levels')),
    createAdminLevel: (input) => request<AdminLevel>('POST', '/api/admin-levels', { body: input }),
    updateAdminLevel: (id, input) => request<AdminLevel>('PUT', `/api/admin-levels/${id}`, { body: input }),
    deleteAdminLevel: (id) => request<void>('DELETE', `/api/admin-levels/${id}`),
    listAdmins: (page) => request<Paginated<Admin>>('GET', '/api/admins', { query: { page } }),
    createAdmin: (input) => request<Admin>('POST', '/api/admins', { body: input }),
    updateAdmin: (memberId, input) => request<Admin>('PATCH', `/api/admins/${memberId}`, { body: input }),
    removeAdmin: (memberId) => request<void>('DELETE', `/api/admins/${memberId}`),
  }
}
