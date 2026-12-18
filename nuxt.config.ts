// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['nuxt-svg-sprite-icon', 'nuxt-skills'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // 後台不需要 SEO，token 也放在瀏覽器，所以整站只跑在前端
  ssr: false,

  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    public: {
      // 後端網址，例如 http://localhost:8787；留空就用 app/mocks 的假資料。可用 NUXT_PUBLIC_API_BASE 覆寫
      apiBase: '',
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
