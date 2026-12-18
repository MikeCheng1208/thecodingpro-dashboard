/** 後端的密碼規則：8 到 72 個字元。回傳要顯示的錯誤，沒問題就是 undefined */
export function passwordError(value: string, emptyMessage = '請輸入密碼') {
  if (value === '') return emptyMessage
  if (value.length < 8) return `密碼至少要 8 個字元，現在是 ${value.length} 個`
  if (value.length > 72) return `密碼最多 72 個字元，現在是 ${value.length} 個`
  return undefined
}
