import type { OrderStatus } from '~/types/api'

const TIME_ZONE = 'Asia/Taipei'

const currency = new Intl.NumberFormat('zh-TW')
const dateTime = new Intl.DateTimeFormat('zh-TW', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const dateOnly = new Intl.DateTimeFormat('zh-TW', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** 新台幣整數金額，例如 NT$3,200 */
export const formatCurrency = (amount: number) => `NT$${currency.format(amount)}`

export const formatNumber = (value: number) => currency.format(value)

/** 台北時間，例如 2026/12/17 14:40 */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))

export const formatDate = (iso: string) => dateOnly.format(new Date(iso))

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: '未付款',
  paid: '已付款',
  cancelled: '已取消',
}
