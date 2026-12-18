import { cloudflare } from '@cloudflare/vite-plugin'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['nuxt-svg-sprite-icon', 'nuxt-skills'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // 後台不需要 SEO，token 也放在瀏覽器，所以整站只跑在前端
  ssr: false,

  css: ['~/assets/css/main.css'],

  // 部署到 Cloudflare Workers：由 Cloudflare 的 Vite 外掛產生部署用的檔案，設定在 cloudflare.config.ts。
  // 整站是純靜態的單頁應用，不需要 Nuxt 的伺服器。
  vite: {
    plugins: [cloudflare()],
  },
  server: {
    builder: 'vite',
  },

  runtimeConfig: {
    public: {
      // 後端網址，例如 http://localhost:5173；留空就用 app/mocks 的假資料。
      // 這裡直接讀環境變數（.env 也會被載入）：整站沒有 Nuxt 的伺服器，
      // 不會在執行時套用 NUXT_PUBLIC_* 的覆寫，所以網址是在建置的當下寫進檔案的。
      apiBase: process.env.NUXT_PUBLIC_API_BASE ?? '',
    },
  },

  svgSprite: {
    input: './app/assets/svg',
    output: './app/assets/sprite/gen',
  },

  app: {
    head: {
      htmlAttrs: { lang: 'zh-Hant-TW' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#ffffff' },
        { name: 'robots', content: 'noindex, nofollow' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Chivo:wght@400..700&family=Chivo+Mono:wght@400..500&family=Noto+Sans+TC:wght@400..700&display=swap',
        },
      ],
    },
  },
})
