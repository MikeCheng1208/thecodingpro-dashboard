import type { Identity, Permission, Session } from '~/types/api'

const STORAGE_KEY = 'course-admin.session'

function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    // 舊版只存 token 與名稱；少了身分與權限就當作沒登入，重新登入一次
    const valid =
      typeof parsed?.token === 'string' &&
      typeof parsed?.name === 'string' &&
      (parsed.role === 'owner' || parsed.role === 'admin') &&
      Array.isArray(parsed.permissions)
    return valid ? parsed : null
  } catch {
    return null
  }
}

/** 登入狀態與權限；沒有登出 API，登出就是把 token 丟掉 */
export function useAuth() {
  const session = useState<Session | null>('session', readStoredSession)

  function setSession(next: Session | null) {
    session.value = next
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else localStorage.removeItem(STORAGE_KEY)
  }

  /** 後端回報最新的身分與權限時更新；回傳權限或等級是否真的變了 */
  function setIdentity(identity: Identity) {
    const current = session.value
    if (!current) return false
    const changed =
      current.role !== identity.role ||
      current.level?.id !== identity.level?.id ||
      current.permissions.join() !== identity.permissions.join()
    setSession({ token: current.token, name: identity.name, role: identity.role, level: identity.level, permissions: identity.permissions })
    return changed
  }

  /** 改密碼後舊 token 失效，換上新的 */
  function setToken(token: string) {
    if (session.value) setSession({ ...session.value, token })
  }

  const can = (permission: Permission) => session.value?.permissions.includes(permission) ?? false

  return {
    session: readonly(session) as Readonly<Ref<Session | null>>,
    isLoggedIn: computed(() => session.value !== null),
    isOwner: computed(() => session.value?.role === 'owner'),
    can,
    setSession,
    setIdentity,
    setToken,
    clearSession: () => setSession(null),
  }
}
