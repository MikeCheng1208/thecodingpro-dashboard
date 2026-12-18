export type ToastTone = 'success' | 'error'
export interface Toast {
  id: number
  message: string
  tone: ToastTone
}

let nextId = 1

export function useToast() {
  const toasts = useState<Toast[]>('toasts', () => [])

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function show(message: string, tone: ToastTone = 'success') {
    const id = nextId++
    toasts.value = [...toasts.value.slice(-2), { id, message, tone }]
    // 錯誤訊息留久一點，讓人來得及讀完
    setTimeout(() => dismiss(id), tone === 'error' ? 6000 : 3500)
  }

  return { toasts, show, dismiss }
}
