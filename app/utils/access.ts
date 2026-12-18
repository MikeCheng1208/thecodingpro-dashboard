import type { Identity, Permission } from '~/types/api'

interface Section {
  to: string
  label: string
  icon: string
  /** 登入者看不看得到這一區 */
  allow: (identity: Identity) => boolean
}

const has = (identity: Identity, ...codes: Permission[]) => codes.some((code) => identity.permissions.includes(code))

/** 後台的四區；選單、路由守衛、登入後落在哪一頁都看這一份 */
export const SECTIONS: Section[] = [
  // 只看得到統計卡片的人也進得了訂單頁，只是看不到明細
  { to: '/orders', label: '訂單', icon: 'orders', allow: (identity) => has(identity, 'orders.view', 'orders.summary') },
  { to: '/members', label: '會員', icon: 'members', allow: (identity) => has(identity, 'members.view') },
  { to: '/courses', label: '課程', icon: 'courses', allow: (identity) => has(identity, 'courses.view') },
  // 管理員與等級只有擁有者能管
  { to: '/admins', label: '管理員', icon: 'shield', allow: (identity) => identity.role === 'owner' },
]

/** 什麼都看不到的人（等級一個權限都沒勾）會被帶到這一頁 */
export const NO_ACCESS_PATH = '/no-access'

export const sectionOf = (path: string) => SECTIONS.find((section) => path === section.to || path.startsWith(`${section.to}/`))

export const visibleSections = (identity: Identity | null) => (identity ? SECTIONS.filter((section) => section.allow(identity)) : [])

/** 登入後的第一頁：選單上第一個看得到的區 */
export const homePath = (identity: Identity | null) => visibleSections(identity)[0]?.to ?? NO_ACCESS_PATH

export function canVisit(identity: Identity | null, path: string) {
  if (!identity) return false
  if (path === NO_ACCESS_PATH) return visibleSections(identity).length === 0
  const section = sectionOf(path)
  // 不在四區裡的路徑交給 router 自己回 404
  return section ? section.allow(identity) : true
}

export const roleLabel = (identity: Identity) => (identity.role === 'owner' ? '擁有者' : (identity.level?.name ?? '管理員'))
