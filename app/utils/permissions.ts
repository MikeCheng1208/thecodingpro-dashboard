import type { Permission, PermissionItem } from '~/types/api'

/** 每個權限實際會開放什麼，給設定等級的畫面當說明 */
export const PERMISSION_DETAIL: Record<Permission, string> = {
  'orders.view': '訂單編號、狀態、建立與付款時間、課程名稱、會員姓名',
  'orders.amount': '每筆訂單的金額',
  'orders.summary': '營業額、已付款與未付款的訂單數',
  'orders.update': '把未付款的訂單改成已付款或已取消',
  'members.view': '會員姓名、加入時間、訂單數',
  'members.email': '會員列表與訂單上的 Email，也能用 Email 搜尋',
  'members.spending': '每位會員已付款的總金額',
  'members.write': '新增會員；刪除會員時會連同他的訂單一起刪掉，不能復原',
  'courses.view': '課程名稱與是否上架',
  'courses.price': '每門課程的價格',
  'courses.write': '新增課程，修改名稱、價格與上架狀態',
}

/** 建立等級時可以直接套用的範本，跟後端在全新資料庫附的四個範例等級一樣 */
export const LEVEL_TEMPLATES: { name: string; description: string; permissions: Permission[] }[] = [
  {
    name: '客服',
    description: '查訂單與會員、改訂單狀態',
    permissions: ['orders.view', 'orders.amount', 'orders.update', 'members.view', 'members.email', 'members.spending'],
  },
  { name: '講師', description: '看課程賣了幾筆、新增與編輯課程', permissions: ['orders.view', 'courses.view', 'courses.price', 'courses.write'] },
  { name: '財務', description: '看訂單金額與營收統計，只看不改', permissions: ['orders.view', 'orders.amount', 'orders.summary'] },
  { name: '觀察者', description: '只看統計卡片', permissions: ['orders.summary'] },
]

export interface PermissionGroup {
  name: string
  items: PermissionItem[]
}

/** 照後端回傳的順序，把權限依「訂單、會員、課程」分組 */
export function groupPermissions(catalog: PermissionItem[]): PermissionGroup[] {
  const groups: PermissionGroup[] = []
  for (const item of catalog) {
    const group = groups.find((entry) => entry.name === item.group)
    if (group) group.items.push(item)
    else groups.push({ name: item.group, items: [item] })
  }
  return groups
}

/**
 * 這個權限還缺哪些前置條件。沒缺就是 null；有缺就回一句可以直接顯示的話。
 * 後端存檔時不會自動補勾，所以前端在勾選時就要擋。
 */
export function missingPrerequisite(item: PermissionItem, chosen: ReadonlySet<Permission>, catalog: PermissionItem[]) {
  const label = (code: Permission) => `「${catalog.find((entry) => entry.code === code)?.label ?? code}」`
  const missing = item.requires.filter((code) => !chosen.has(code))
  if (missing.length > 0) return `要先勾選${missing.map(label).join('、')}`
  if (item.requiresAny.length > 0 && !item.requiresAny.some((code) => chosen.has(code))) {
    return `要先勾選${item.requiresAny.map(label).join('或')}`
  }
  return null
}

/** 取消一個權限後，把靠它才能成立的其他權限一起拿掉，直到沒有東西需要再拿掉 */
export function prunePermissions(chosen: ReadonlySet<Permission>, catalog: PermissionItem[]) {
  const next = new Set(chosen)
  let changed = true
  while (changed) {
    changed = false
    for (const item of catalog) {
      if (next.has(item.code) && missingPrerequisite(item, next, catalog)) {
        next.delete(item.code)
        changed = true
      }
    }
  }
  return next
}
