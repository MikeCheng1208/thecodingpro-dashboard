// 欄位以 thecodingpro-api-server 的 API 為準。
// 標成可有可無（?）的欄位，是後端在登入者沒有對應權限時「直接不回傳」的欄位。

export type OrderStatus = 'pending' | 'paid' | 'cancelled'

/** 後端寫死的 11 個權限項目 */
export type Permission =
  | 'orders.view'
  | 'orders.amount'
  | 'orders.summary'
  | 'orders.update'
  | 'members.view'
  | 'members.email'
  | 'members.spending'
  | 'members.write'
  | 'courses.view'
  | 'courses.price'
  | 'courses.write'

export interface Order {
  id: number
  orderNo: string
  /** 需要 orders.amount */
  amount?: number
  status: OrderStatus
  createdAt: string
  paidAt: string | null
  /** email 需要 members.email */
  member: { id: number; name: string; email?: string }
  course: { id: number; name: string }
}

export interface Member {
  id: number
  name: string
  /** 需要 members.email */
  email?: string
  createdAt: string
  orderCount: number
  /** 需要 members.spending */
  totalSpent?: number
  /** 只有擁有者看得到；不是管理員的會員是 null */
  admin?: { levelId: number; levelName: string } | null
}

/** 新增會員只填這兩欄；id 與加入時間由後端產生 */
export interface MemberInput {
  name: string
  email: string
}

export interface Course {
  id: number
  name: string
  /** 需要 courses.price */
  price?: number
  isPublished: boolean
}

export interface CourseInput {
  name: string
  price: number
  isPublished: boolean
}

export interface Paginated<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
}

export interface OrderSummary {
  revenue: number
  paidCount: number
  pendingCount: number
}

export interface OrderList extends Paginated<Order> {
  /** 需要 orders.summary */
  summary?: OrderSummary
}

export interface OrderQuery {
  q?: string
  status?: OrderStatus
  memberId?: number
  page?: number
}

export interface MemberQuery {
  q?: string
  page?: number
}

// ----- 身分與權限 -----

export type Role = 'owner' | 'admin'

export interface LevelRef {
  id: number
  name: string
}

/** 登入者是誰、能做什麼；登入與 GET /api/auth/me 回的是同一份 */
export interface Identity {
  name: string
  role: Role
  /** 擁有者沒有等級 */
  level: LevelRef | null
  permissions: Permission[]
}

export interface Session extends Identity {
  token: string
}

export interface PermissionItem {
  code: Permission
  group: string
  label: string
  /** 全部都要先勾 */
  requires: Permission[]
  /** 至少要勾其中一個 */
  requiresAny: Permission[]
}

export interface AdminLevel {
  id: number
  name: string
  description: string
  permissions: Permission[]
  adminCount: number
}

export interface AdminLevelInput {
  name: string
  description: string
  permissions: Permission[]
}

/** 管理員就是被指派的會員，名稱與 Email 都是會員的 */
export interface Admin {
  memberId: number
  name: string
  email: string
  level: LevelRef
  assignedAt: string
}

export interface AdminAssignInput {
  memberId: number
  levelId: number
  password: string
}

/** 換等級、重設密碼，至少給一個 */
export interface AdminChangeInput {
  levelId?: number
  password?: string
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'ORDER_NOT_PENDING'
  | 'EMAIL_TAKEN'
  | 'MEMBER_IS_ADMIN'
  | 'ALREADY_ADMIN'
  | 'LEVEL_NAME_TAKEN'
  | 'LEVEL_IN_USE'
  | 'NETWORK_ERROR'
  | (string & {})

/** 後端錯誤格式 `{ error: { code, message } }` 轉成的例外 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** 後端全部的 API；假資料與真正的後端都實作這一份 */
export interface AdminApi {
  login(email: string, password: string): Promise<Session>
  me(): Promise<Identity>
  /** 只有管理員能用；成功後舊 token 失效，要換上回傳的新 token */
  changePassword(currentPassword: string, newPassword: string): Promise<{ token: string }>

  listOrders(query?: OrderQuery): Promise<OrderList>
  /** 給只有 orders.summary、看不到訂單明細的人用 */
  getOrderSummary(): Promise<OrderSummary>
  updateOrderStatus(id: number, status: 'paid' | 'cancelled'): Promise<Order>
  listMembers(query?: MemberQuery): Promise<Paginated<Member>>
  /** 需要 members.write */
  createMember(input: MemberInput): Promise<Member>
  /** 需要 members.write；會連同這位會員的訂單一起刪掉，無法復原 */
  deleteMember(id: number): Promise<void>
  listCourses(page?: number): Promise<Paginated<Course>>
  createCourse(input: CourseInput): Promise<Course>
  updateCourse(id: number, input: CourseInput): Promise<Course>

  // 以下只有擁有者能用
  listPermissions(): Promise<PermissionItem[]>
  listAdminLevels(): Promise<AdminLevel[]>
  createAdminLevel(input: AdminLevelInput): Promise<AdminLevel>
  updateAdminLevel(id: number, input: AdminLevelInput): Promise<AdminLevel>
  deleteAdminLevel(id: number): Promise<void>
  listAdmins(page?: number): Promise<Paginated<Admin>>
  createAdmin(input: AdminAssignInput): Promise<Admin>
  updateAdmin(memberId: number, input: AdminChangeInput): Promise<Admin>
  removeAdmin(memberId: number): Promise<void>
}
