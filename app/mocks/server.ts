// 沒設定後端網址時用的假後端：行為照 thecodingpro-api-server 的實作（含等級、管理員與權限），
// 資料只存在記憶體裡，重新整理就會回到假資料的初始狀態。
import { ApiError } from '~/types/api'
import type {
  Admin,
  AdminApi,
  AdminLevel,
  AdminLevelInput,
  Course,
  CourseInput,
  Identity,
  Member,
  MemberInput,
  Order,
  OrderStatus,
  Permission,
  PermissionItem,
} from '~/types/api'
import coursesSeed from './courses.json'
import membersSeed from './members.json'
import ordersSeed from './orders.json'

type OrderRow = {
  id: number
  orderNo: string
  memberId: number
  courseId: number
  amount: number
  status: OrderStatus
  createdAt: string
  paidAt: string | null
}
type MemberRow = { id: number; name: string; email: string; createdAt: string }
type CourseRow = { id: number; name: string; price: number; isPublished: boolean }
type LevelRow = { id: number; name: string; description: string; permissions: Permission[] }
type AdminRow = { memberId: number; levelId: number; password: string; key: number; createdAt: string }

const PAGE_SIZE = 20
const OWNER_TOKEN = 'mock-token'
const DEMO_PASSWORD = 'demo1234'

// 跟後端 src/lib/permissions.ts 同一份
const PERMISSIONS: PermissionItem[] = [
  { code: 'orders.view', group: '訂單', label: '看訂單列表', requires: [], requiresAny: [] },
  { code: 'orders.amount', group: '訂單', label: '看訂單金額', requires: ['orders.view'], requiresAny: [] },
  { code: 'orders.summary', group: '訂單', label: '看統計卡片', requires: [], requiresAny: [] },
  { code: 'orders.update', group: '訂單', label: '改訂單狀態', requires: ['orders.view'], requiresAny: [] },
  { code: 'members.view', group: '會員', label: '看會員列表', requires: [], requiresAny: [] },
  { code: 'members.email', group: '會員', label: '看會員 Email', requires: [], requiresAny: ['orders.view', 'members.view'] },
  { code: 'members.spending', group: '會員', label: '看會員累計消費', requires: ['members.view'], requiresAny: [] },
  { code: 'members.write', group: '會員', label: '新增與刪除會員', requires: ['members.view', 'members.email'], requiresAny: [] },
  { code: 'courses.view', group: '課程', label: '看課程列表', requires: [], requiresAny: [] },
  { code: 'courses.price', group: '課程', label: '看課程價格', requires: ['courses.view'], requiresAny: [] },
  { code: 'courses.write', group: '課程', label: '新增與編輯課程', requires: ['courses.view', 'courses.price'], requiresAny: [] },
]
const ALL_PERMISSIONS = PERMISSIONS.map((item) => item.code)
const labelOf = (code: Permission) => PERMISSIONS.find((item) => item.code === code)!.label
const sortPermissions = (codes: Iterable<string>) => {
  const chosen = new Set(codes)
  return ALL_PERMISSIONS.filter((code) => chosen.has(code))
}

const orders: OrderRow[] = structuredClone(ordersSeed) as OrderRow[]
const members: MemberRow[] = structuredClone(membersSeed)
const courses: CourseRow[] = structuredClone(coursesSeed)

// 後端在全新資料庫會附的四個範例等級
const levels: LevelRow[] = [
  {
    id: 1,
    name: '客服',
    description: '查訂單與會員、改訂單狀態',
    permissions: ['orders.view', 'orders.amount', 'orders.update', 'members.view', 'members.email', 'members.spending'],
  },
  { id: 2, name: '講師', description: '看課程賣了幾筆、新增與編輯課程', permissions: ['orders.view', 'courses.view', 'courses.price', 'courses.write'] },
  { id: 3, name: '財務', description: '看訂單金額與營收統計，只看不改', permissions: ['orders.view', 'orders.amount', 'orders.summary'] },
  { id: 4, name: '觀察者', description: '只看統計卡片', permissions: ['orders.summary'] },
]

// 每個範例等級各放一位管理員，方便預覽不同權限看到的畫面
const admins: AdminRow[] = [
  { memberId: 1, levelId: 1, password: DEMO_PASSWORD, key: 1, createdAt: '2026-12-10T02:10:00Z' },
  { memberId: 2, levelId: 2, password: DEMO_PASSWORD, key: 1, createdAt: '2026-12-11T06:30:00Z' },
  { memberId: 3, levelId: 3, password: DEMO_PASSWORD, key: 1, createdAt: '2026-12-12T08:45:00Z' },
  { memberId: 4, levelId: 4, password: DEMO_PASSWORD, key: 1, createdAt: '2026-12-15T03:20:00Z' },
]

export const MOCK_ADMIN = {
  email: 'admin@example.com',
  password: DEMO_PASSWORD,
  name: '管理員',
}

/** 登入頁在假資料模式列出來的測試帳號 */
export const MOCK_ACCOUNTS = [
  { label: '擁有者', email: MOCK_ADMIN.email, password: MOCK_ADMIN.password },
  ...admins.map((admin) => ({
    label: levels.find((level) => level.id === admin.levelId)!.name,
    email: members.find((member) => member.id === admin.memberId)!.email,
    password: admin.password,
  })),
]

const wait = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms))
const includes = (text: string, keyword: string) => text.toLowerCase().includes(keyword.toLowerCase())
const now = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
const badRequest = (message: string) => new ApiError(400, 'VALIDATION_ERROR', message)
const notFound = (message: string) => new ApiError(404, 'NOT_FOUND', message)
const adminToken = (admin: AdminRow) => `mock-admin:${admin.memberId}:${admin.key}`

function paginate<T>(rows: T[], page = 1) {
  return {
    data: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: rows.length,
    page,
    pageSize: PAGE_SIZE,
  }
}

type Caller = { identity: Identity; permissions: Set<Permission>; admin: AdminRow | null }

function describeAdmin(admin: AdminRow): Identity {
  const level = levels.find((item) => item.id === admin.levelId)!
  return {
    name: members.find((member) => member.id === admin.memberId)!.name,
    role: 'admin',
    level: { id: level.id, name: level.name },
    permissions: sortPermissions(level.permissions),
  }
}

const OWNER: Identity = { name: MOCK_ADMIN.name, role: 'owner', level: null, permissions: ALL_PERMISSIONS }

// 沒有權限看的欄位直接不放進回應，不是回 null
function toOrder(row: OrderRow, permissions: Set<Permission>): Order {
  const member = members.find((m) => m.id === row.memberId)!
  const course = courses.find((c) => c.id === row.courseId)!
  return {
    id: row.id,
    orderNo: row.orderNo,
    ...(permissions.has('orders.amount') ? { amount: row.amount } : {}),
    status: row.status,
    createdAt: row.createdAt,
    paidAt: row.paidAt,
    member: { id: member.id, name: member.name, ...(permissions.has('members.email') ? { email: member.email } : {}) },
    course: { id: course.id, name: course.name },
  }
}

const toCourse = (row: CourseRow, permissions: Set<Permission>): Course => ({
  id: row.id,
  name: row.name,
  ...(permissions.has('courses.price') ? { price: row.price } : {}),
  isPublished: row.isPublished,
})

function toAdmin(row: AdminRow): Admin {
  const member = members.find((m) => m.id === row.memberId)!
  const level = levels.find((l) => l.id === row.levelId)!
  return { memberId: member.id, name: member.name, email: member.email, level: { id: level.id, name: level.name }, assignedAt: row.createdAt }
}

const toLevel = (row: LevelRow): AdminLevel => ({
  id: row.id,
  name: row.name,
  description: row.description,
  permissions: sortPermissions(row.permissions),
  adminCount: admins.filter((admin) => admin.levelId === row.id).length,
})

function readSummary() {
  const paid = orders.filter((row) => row.status === 'paid')
  return {
    revenue: paid.reduce((sum, row) => sum + row.amount, 0),
    paidCount: paid.length,
    pendingCount: orders.filter((row) => row.status === 'pending').length,
  }
}

function parseCourseInput(input: CourseInput): CourseInput {
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const length = [...name].length
  if (length < 1 || length > 50) throw badRequest('name 必須是 1 到 50 個字')
  if (!Number.isSafeInteger(input.price) || input.price < 0) throw badRequest('price 必須是 0 以上的整數')
  return { name, price: input.price, isPublished: Boolean(input.isPublished) }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function parseMemberInput(input: MemberInput): MemberInput {
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const length = [...name].length
  if (length < 1 || length > 50) throw badRequest('name 必須是 1 到 50 個字')
  if (typeof input.email !== 'string') throw badRequest('email 必填，且必須是字串')
  const email = input.email.trim().toLowerCase()
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) throw badRequest('email 格式不正確')
  return { name, email }
}

function parseLevelInput(input: AdminLevelInput): AdminLevelInput {
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const length = [...name].length
  if (length < 1 || length > 30) throw badRequest('name 必須是 1 到 30 個字')
  const description = input.description ?? ''
  if ([...description].length > 200) throw badRequest('description 最多 200 個字')
  if (!Array.isArray(input.permissions)) throw badRequest('permissions 必填，且必須是陣列')

  const chosen = new Set(input.permissions)
  for (const code of chosen) {
    if (!ALL_PERMISSIONS.includes(code)) throw badRequest(`permissions 有不認得的項目：${String(code)}`)
  }
  for (const item of PERMISSIONS) {
    if (!chosen.has(item.code)) continue
    const missing = item.requires.find((code) => !chosen.has(code))
    if (missing) throw badRequest(`勾選「${item.label}」之前要先勾選「${labelOf(missing)}」`)
    if (item.requiresAny.length > 0 && !item.requiresAny.some((code) => chosen.has(code))) {
      const options = item.requiresAny.map((code) => `「${labelOf(code)}」`).join('或')
      throw badRequest(`勾選「${item.label}」之前要先勾選${options}`)
    }
  }
  return { name, description, permissions: sortPermissions(chosen) }
}

function parsePassword(value: unknown, field: string) {
  if (typeof value !== 'string') throw badRequest(`${field} 必填，且必須是字串`)
  if (value.length < 8 || value.length > 72) throw badRequest(`${field} 必須是 8 到 72 個字元`)
  return value
}

export function createMockApi(getToken: () => string | null): AdminApi {
  // 每個請求都重新查一次身分：拔除、換等級、改等級的權限，下一個請求就生效
  function auth(): Caller {
    const token = getToken()
    if (token === OWNER_TOKEN) return { identity: OWNER, permissions: new Set(ALL_PERMISSIONS), admin: null }
    const admin = admins.find((row) => adminToken(row) === token)
    if (!admin) throw new ApiError(401, 'UNAUTHORIZED', '登入已失效，請重新登入')
    const identity = describeAdmin(admin)
    return { identity, permissions: new Set(identity.permissions), admin }
  }

  function need(permission: Permission) {
    const caller = auth()
    if (!caller.permissions.has(permission)) throw new ApiError(403, 'FORBIDDEN', '你沒有這個操作的權限')
    return caller
  }

  function owner() {
    const caller = auth()
    if (caller.identity.role !== 'owner') throw new ApiError(403, 'FORBIDDEN', '這個操作只有擁有者能做')
    return caller
  }

  return {
    async login(email, password) {
      await wait(400)
      const normalized = email.trim().toLowerCase()
      if (normalized === MOCK_ADMIN.email && password === MOCK_ADMIN.password) return { token: OWNER_TOKEN, ...OWNER }
      const admin = admins.find((row) => members.find((m) => m.id === row.memberId)!.email.toLowerCase() === normalized)
      if (!admin || admin.password !== password) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email 或密碼錯誤')
      return { token: adminToken(admin), ...describeAdmin(admin) }
    },

    async me() {
      await wait(120)
      return { ...auth().identity }
    },

    async changePassword(currentPassword, newPassword) {
      await wait(350)
      const { admin } = auth()
      const parsed = parsePassword(newPassword, 'newPassword')
      if (!admin) throw new ApiError(403, 'FORBIDDEN', '擁有者的密碼設定在環境變數，不能從這裡修改')
      if (admin.password !== currentPassword) throw new ApiError(401, 'INVALID_CREDENTIALS', '目前的密碼不正確')
      admin.password = parsed
      admin.key += 1
      return { token: adminToken(admin) }
    },

    async listOrders(query = {}) {
      await wait()
      const { permissions } = need('orders.view')
      const q = query.q?.trim()
      const rows = orders
        .filter((row) => {
          if (query.status && row.status !== query.status) return false
          if (query.memberId && row.memberId !== query.memberId) return false
          if (q) {
            // 看不到 Email 的人不能用搜尋去猜 Email，只比對訂單編號
            const email = permissions.has('members.email') ? members.find((m) => m.id === row.memberId)!.email : ''
            if (!includes(row.orderNo, q) && !includes(email, q)) return false
          }
          return true
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)

      return {
        ...paginate(rows.map((row) => toOrder(row, permissions)), query.page),
        // 數字卡看的是全部訂單，不受篩選條件影響
        ...(permissions.has('orders.summary') ? { summary: readSummary() } : {}),
      }
    },

    async getOrderSummary() {
      await wait()
      need('orders.summary')
      return readSummary()
    },

    async updateOrderStatus(id, status) {
      await wait(350)
      const { permissions } = need('orders.update')
      const row = orders.find((o) => o.id === id)
      if (!row) throw notFound('找不到這筆訂單')
      if (row.status !== 'pending') throw new ApiError(409, 'ORDER_NOT_PENDING', '只有未付款的訂單可以修改狀態')
      row.status = status
      row.paidAt = status === 'paid' ? now() : null
      return toOrder(row, permissions)
    },

    async listMembers(query = {}) {
      await wait()
      const { permissions, identity } = need('members.view')
      const q = query.q?.trim()
      const canEmail = permissions.has('members.email')
      const rows: Member[] = members
        .filter((m) => !q || includes(m.name, q) || (canEmail && includes(m.email, q)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
        .map((m) => {
          const own = orders.filter((o) => o.memberId === m.id)
          const admin = admins.find((row) => row.memberId === m.id)
          return {
            id: m.id,
            name: m.name,
            ...(canEmail ? { email: m.email } : {}),
            createdAt: m.createdAt,
            orderCount: own.length,
            ...(permissions.has('members.spending')
              ? { totalSpent: own.filter((o) => o.status === 'paid').reduce((sum, o) => sum + o.amount, 0) }
              : {}),
            // 誰是管理員只有擁有者看得到
            ...(identity.role === 'owner'
              ? { admin: admin ? { levelId: admin.levelId, levelName: levels.find((l) => l.id === admin.levelId)!.name } : null }
              : {}),
          }
        })
      return paginate(rows, query.page)
    },

    async createMember(input) {
      await wait(350)
      const { permissions, identity } = need('members.write')
      const parsed = parseMemberInput(input)
      if (members.some((m) => m.email.toLowerCase() === parsed.email)) {
        throw new ApiError(409, 'EMAIL_TAKEN', '這個 Email 已經有會員在用')
      }
      const member: MemberRow = { id: Math.max(0, ...members.map((m) => m.id)) + 1, ...parsed, createdAt: now() }
      members.push(member)
      return {
        ...member,
        orderCount: 0,
        ...(permissions.has('members.spending') ? { totalSpent: 0 } : {}),
        ...(identity.role === 'owner' ? { admin: null } : {}),
      }
    },

    async deleteMember(id) {
      await wait(350)
      need('members.write')
      const index = members.findIndex((m) => m.id === id)
      if (index === -1) throw notFound('找不到這位會員')
      if (admins.some((admin) => admin.memberId === id)) {
        throw new ApiError(409, 'MEMBER_IS_ADMIN', '這位會員是管理員，請先拔除管理員身分再刪除')
      }
      // 連同這位會員所有的訂單一起刪
      for (let i = orders.length - 1; i >= 0; i--) {
        if (orders[i]!.memberId === id) orders.splice(i, 1)
      }
      members.splice(index, 1)
    },

    async listCourses(page = 1) {
      await wait()
      const { permissions } = need('courses.view')
      return paginate(
        [...courses].sort((a, b) => b.id - a.id).map((row) => toCourse(row, permissions)),
        page,
      )
    },

    async createCourse(input) {
      await wait(350)
      const { permissions } = need('courses.write')
      const course: CourseRow = { id: Math.max(0, ...courses.map((c) => c.id)) + 1, ...parseCourseInput(input) }
      courses.push(course)
      return toCourse(course, permissions)
    },

    async updateCourse(id, input) {
      await wait(350)
      const { permissions } = need('courses.write')
      const parsed = parseCourseInput(input)
      const course = courses.find((c) => c.id === id)
      if (!course) throw notFound('找不到這門課程')
      Object.assign(course, parsed)
      return toCourse(course, permissions)
    },

    async listPermissions() {
      await wait(120)
      owner()
      return structuredClone(PERMISSIONS)
    },

    async listAdminLevels() {
      await wait()
      owner()
      return [...levels].sort((a, b) => a.id - b.id).map(toLevel)
    },

    async createAdminLevel(input) {
      await wait(350)
      owner()
      const parsed = parseLevelInput(input)
      if (levels.some((level) => level.name === parsed.name)) throw new ApiError(409, 'LEVEL_NAME_TAKEN', '已經有同名的等級')
      const level: LevelRow = { id: Math.max(0, ...levels.map((l) => l.id)) + 1, ...parsed }
      levels.push(level)
      return toLevel(level)
    },

    async updateAdminLevel(id, input) {
      await wait(350)
      owner()
      const parsed = parseLevelInput(input)
      const level = levels.find((l) => l.id === id)
      if (!level) throw notFound('找不到這個等級')
      if (levels.some((l) => l.name === parsed.name && l.id !== id)) throw new ApiError(409, 'LEVEL_NAME_TAKEN', '已經有同名的等級')
      Object.assign(level, parsed)
      return toLevel(level)
    },

    async deleteAdminLevel(id) {
      await wait(350)
      owner()
      const index = levels.findIndex((l) => l.id === id)
      if (index === -1) throw notFound('找不到這個等級')
      if (admins.some((admin) => admin.levelId === id)) {
        throw new ApiError(409, 'LEVEL_IN_USE', '還有管理員在用這個等級，請先把他們換到別的等級或拔除')
      }
      levels.splice(index, 1)
    },

    async listAdmins(page = 1) {
      await wait()
      owner()
      const rows = [...admins].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.memberId - a.memberId)
      return paginate(rows.map(toAdmin), page)
    },

    async createAdmin(input) {
      await wait(350)
      owner()
      const password = parsePassword(input.password, 'password')
      if (!levels.some((l) => l.id === input.levelId)) throw badRequest('levelId 指到的等級不存在')
      if (!members.some((m) => m.id === input.memberId)) throw notFound('找不到這位會員')
      if (admins.some((row) => row.memberId === input.memberId)) throw new ApiError(409, 'ALREADY_ADMIN', '這位會員已經是管理員')
      const admin: AdminRow = { memberId: input.memberId, levelId: input.levelId, password, key: Date.now(), createdAt: now() }
      admins.push(admin)
      return toAdmin(admin)
    },

    async updateAdmin(memberId, input) {
      await wait(350)
      owner()
      if (input.levelId === undefined && input.password === undefined) throw badRequest('levelId 與 password 至少要給一個')
      const password = input.password === undefined ? undefined : parsePassword(input.password, 'password')
      const admin = admins.find((row) => row.memberId === memberId)
      if (!admin) throw notFound('這位會員不是管理員')
      if (input.levelId !== undefined) {
        if (!levels.some((l) => l.id === input.levelId)) throw badRequest('levelId 指到的等級不存在')
        admin.levelId = input.levelId
      }
      if (password !== undefined) {
        // 重設密碼會讓對方原本的 token 失效
        admin.password = password
        admin.key += 1
      }
      return toAdmin(admin)
    },

    async removeAdmin(memberId) {
      await wait(350)
      owner()
      const index = admins.findIndex((row) => row.memberId === memberId)
      if (index === -1) throw notFound('這位會員不是管理員')
      admins.splice(index, 1)
    },
  }
}
