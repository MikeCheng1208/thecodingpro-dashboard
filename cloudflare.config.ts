import { defineConfig } from 'cf/config'

// 部署到 Cloudflare Workers 的設定，`npm run deploy`（cf deploy）會讀這一份。
// 後台只有靜態檔，沒有伺服器端程式，所以不用設定 entrypoint。
export default defineConfig({
  worker: {
    name: 'thecodingpro-dashboard',
    compatibilityDate: '2026-12-08',
    assets: {
      // 後台是單頁應用，建置後只有一個 index.html，/members、/courses 這些網址沒有對應的檔案。
      // 找不到檔案時要回 index.html，交給前端的路由處理；
      // 少了這一行，直接開子頁的網址或在子頁重新整理都會是 404。
      notFoundHandling: 'single-page-application',
    },
    observability: { enabled: true },
  },
})
