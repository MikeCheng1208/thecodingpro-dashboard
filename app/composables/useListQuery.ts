import type { LocationQueryRaw } from 'vue-router'

/**
 * 列表頁的搜尋、篩選、頁碼都放在網址上：重新整理、上一頁、把網址貼給同事都會看到同一個畫面。
 */
export function useListQuery() {
  const route = useRoute()
  const router = useRouter()

  const text = (key: string) => computed(() => (typeof route.query[key] === 'string' ? (route.query[key] as string) : ''))

  const positiveInt = (key: string) =>
    computed(() => {
      const value = Number(route.query[key])
      return Number.isSafeInteger(value) && value > 0 ? value : null
    })

  /** 合併進目前的 query；空值會從網址拿掉。push 會留下歷史紀錄，replace 不會 */
  function patch(changes: Record<string, string | number | null | undefined>, mode: 'push' | 'replace' = 'replace') {
    const query: LocationQueryRaw = { ...route.query }
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === undefined || value === '') delete query[key]
      else query[key] = String(value)
    }
    return router[mode]({ query })
  }

  /** 搜尋框：打字停 300ms 才寫回網址，並回到第一頁 */
  function searchBox(key = 'q') {
    const fromUrl = text(key)
    const keyword = ref(fromUrl.value)
    let timer: ReturnType<typeof setTimeout> | undefined

    watch(keyword, (value) => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (value.trim() !== fromUrl.value) patch({ [key]: value.trim(), page: null })
      }, 300)
    })
    // 上一頁、下一頁改到網址時，把搜尋框的字同步回來
    watch(fromUrl, (value) => {
      if (value !== keyword.value.trim()) keyword.value = value
    })
    onBeforeUnmount(() => clearTimeout(timer))

    return keyword
  }

  return { text, positiveInt, patch, searchBox }
}
