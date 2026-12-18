export default defineNuxtRouteMiddleware((to) => {
  const { session } = useAuth()
  const identity = session.value

  if (to.path === '/login') {
    return identity ? navigateTo(homePath(identity), { replace: true }) : undefined
  }
  if (!identity) {
    const query = to.path === '/' ? undefined : { redirect: to.fullPath }
    return navigateTo({ path: '/login', query }, { replace: true })
  }
  // 首頁，以及這個人沒有權限看的頁面，都帶到他看得到的第一頁
  if (to.path === '/' || !canVisit(identity, to.path)) {
    const home = homePath(identity)
    if (home !== to.path) return navigateTo(home, { replace: true })
  }
})
