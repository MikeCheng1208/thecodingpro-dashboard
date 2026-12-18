# TheCodingPro 課程後台

線上課程的管理後台：查訂單與營收、管理會員與課程，並且用「等級」決定每位管理員看得到什麼、能做什麼。

前端是 Nuxt 4 的單頁應用，資料來自另一個專案 `thecodingpro-api-server`（Hono + Cloudflare Workers + D1）。
沒有後端也能跑：把後端網址留空，就會改用內建的假資料。

![訂單頁](docs/screenshots/orders.png)

## 目錄

- [功能](#功能)
- [畫面](#畫面)
- [技術](#技術)
- [快速開始](#快速開始)
- [環境變數](#環境變數)
- [假資料模式](#假資料模式)
- [指令](#指令)
- [頁面與路由](#頁面與路由)
- [身分與權限](#身分與權限)
- [串接的 API](#串接的-api)
- [專案結構](#專案結構)
- [架構說明](#架構說明)
- [設計系統](#設計系統)
- [開發指南](#開發指南)
- [建置與部署](#建置與部署)
- [已知限制](#已知限制)
- [相關專案](#相關專案)

## 功能

**訂單**

- 營業額、已付款、未付款三張統計卡片。
- 用訂單編號或會員 Email 搜尋，依付款狀態篩選，每頁 20 筆。
- 點一列從右側開抽屜看明細，可以用上一筆、下一筆連續看。
- 未付款的訂單可以改成已付款或已取消。改之前會在原地確認一次，改完不能再改。

**會員**

- 用姓名或 Email 搜尋，列出訂單數與累計消費。
- 抽屜裡看這位會員的所有訂單。
- 新增會員（姓名與 Email）。
- 刪除會員。這會連同他的訂單一起刪掉而且不能復原，所以確認文字與按鈕都會寫出會一起刪掉幾筆訂單。

**課程**

- 課程列表，新增與編輯共用一個彈窗：名稱、價格、是否上架。

**管理員與權限**

- 把既有的會員指派成管理員，設定等級與初始密碼。
- 換等級、重設密碼、拔除管理員身分。
- 自訂等級：每個等級勾選 11 個權限項目，內建四個範本可以直接套用。
- 管理員可以自己修改密碼。

**整體體驗**

- 選單、欄位、按鈕都跟著登入者的權限變化，看不到的東西不會出現在畫面上。
- 搜尋、篩選、頁碼、開著的抽屜都記在網址上，重新整理或把網址貼給同事會看到同一個畫面。
- 寬度 960px 以下，側邊選單會變成底部分頁列，表格變成卡片。
- 載入中、沒有資料、搜尋不到、出錯，每一種狀態都有對應的畫面。

## 畫面

| | |
| --- | --- |
| **登入**<br>![登入](docs/screenshots/login.png) | **訂單抽屜：改狀態前先確認**<br>![訂單抽屜](docs/screenshots/order-drawer.png) |
| **會員抽屜：訂單與後台權限**<br>![會員抽屜](docs/screenshots/member-drawer.png) | **管理員列表**<br>![管理員](docs/screenshots/admins.png) |
| **等級與權限**<br>![等級](docs/screenshots/levels.png) | **編輯等級：勾選權限**<br>![編輯等級](docs/screenshots/level-permissions.png) |
| **權限受限時的訂單頁**（講師：沒有金額、Email 與統計）<br>![受限的訂單頁](docs/screenshots/orders-restricted.png) | **手機**<br><img src="docs/screenshots/mobile-orders.png" alt="手機版訂單頁" width="280"> |

截圖都是假資料模式拍的，裡面的姓名與 Email 都是假的。

## 技術

| 項目 | 使用 |
| --- | --- |
| 框架 | [Nuxt](https://nuxt.com) 4.7（`app/` 目錄結構）、Vue 3.5、vue-router 5 |
| 語言 | TypeScript |
| 渲染方式 | 只在瀏覽器執行（`ssr: false`），建置後是純靜態檔 |
| 部署 | Cloudflare Workers 的靜態資產，用 [`cf` CLI](https://developers.cloudflare.com/cf/) 與 `@cloudflare/vite-plugin` |
| 樣式 | 一份手寫的 CSS（`app/assets/css/main.css`），用 CSS 變數當設計 token，沒有用 UI 框架 |
| 圖示 | 27 個 SVG，由 [nuxt-svg-sprite-icon](https://www.npmjs.com/package/nuxt-svg-sprite-icon) 合成 sprite |
| 字型 | Chivo、Chivo Mono、Noto Sans TC（Google Fonts） |
| 抽屜與彈窗 | 瀏覽器原生的 `<dialog>`，焦點鎖定與 Esc 關閉由瀏覽器處理 |
| 狀態管理 | 沒有用 Pinia；登入狀態用 `useState`，列表狀態放在網址 |

## 快速開始

需要 Node.js 22.22.3 以上（或 24.15 以上）與 npm。

```sh
git clone https://github.com/MikeOnlineCourse/thecodingpro-dashboard.git
cd thecodingpro-dashboard
npm install
cp .env.example .env
npm run dev
```

開發伺服器預設在 http://localhost:3000 。

`.env.example` 預設連本機的後端 `http://localhost:5173`，所以要先到 `thecodingpro-api-server` 跑 `npm run dev`。
手邊沒有後端的話，改用假資料模式就能直接看畫面：

```sh
NUXT_PUBLIC_API_BASE= npm run dev
```

## 環境變數

| 變數 | 說明 | 預設 |
| --- | --- | --- |
| `NUXT_PUBLIC_API_BASE` | 後端的網址，結尾不用加 `/`。留空就使用假資料 | 空字串 |

這個值決定資料從哪裡來：

| 值 | 資料來源 | 登入帳號 |
| --- | --- | --- |
| 後端網址，例如 `http://localhost:5173` | 真正的後端 | 擁有者帳號設定在後端的 `cloudflare.config.ts` 與 `.dev.vars`；管理員用自己的 Email 與擁有者設定的密碼 |
| 留空 | `app/mocks` 的假資料 | 登入頁會列出測試帳號，點一下就填入 |

`.env` 不會進版控，只有 `.env.example` 會。這個變數會出現在前端的程式碼裡，不要放任何機密。

## 假資料模式

`app/mocks/server.ts` 是一個跑在瀏覽器裡的假後端，行為照著真正的後端寫：一樣的權限檢查、一樣的欄位隱藏、一樣的錯誤代碼。
資料有 200 筆訂單、50 位會員、8 門課程、4 個等級、4 位管理員。

登入頁在這個模式下會多一塊測試帳號，五種身分各一個：

| 身分 | 看得到什麼 |
| --- | --- |
| 擁有者 | 全部，包含管理員與等級 |
| 客服 | 訂單（含金額、可改狀態）、會員（含 Email 與累計消費） |
| 講師 | 訂單（沒有金額與 Email）、課程（可新增與編輯） |
| 財務 | 訂單（含金額與統計卡片），只看不改 |
| 觀察者 | 只有三張統計卡片 |

資料只存在記憶體，**重新整理頁面就會還原**，包含改過的密碼與新增的資料。

## 指令

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 啟動開發伺服器 |
| `npm run build` | 建置，產出在 `.cloudflare/output` |
| `npm run deploy` | 建置並部署到 Cloudflare Workers（`cf deploy`） |

## 頁面與路由

| 路由 | 內容 | 誰看得到 |
| --- | --- | --- |
| `/login` | Email 與密碼登入。未登入時開任何頁面都會先到這裡，登入後回到原本的網址 | 所有人 |
| `/` | 轉到登入者看得到的第一頁 | 已登入 |
| `/orders` | 統計卡片、搜尋、狀態篩選、訂單列表與抽屜 | `orders.view` 或 `orders.summary` |
| `/members` | 搜尋、會員列表與抽屜、新增與刪除會員 | `members.view` |
| `/courses` | 課程列表、新增與編輯 | `courses.view` |
| `/admins` | 管理員列表：指派、換等級、重設密碼、拔除 | 擁有者 |
| `/admins/levels` | 等級與權限：新增、編輯、刪除等級 | 擁有者 |
| `/no-access` | 說明頁 | 等級一個權限都沒勾的管理員 |

列表的狀態都在網址的 query 上：

| 參數 | 用在 | 意思 |
| --- | --- | --- |
| `q` | 訂單、會員 | 搜尋關鍵字 |
| `status` | 訂單 | `paid`、`pending`、`cancelled` |
| `page` | 全部列表 | 頁碼，第一頁不寫 |
| `order` | 訂單 | 開著的訂單抽屜 |
| `member` | 會員 | 開著的會員抽屜 |

例如 `/orders?status=pending&page=2` 就是未付款訂單的第二頁。

## 身分與權限

身分有兩種：

- **擁有者**：只有一位，帳號設定在後端，不在資料庫裡。擁有全部權限，也只有擁有者能管理管理員與等級。
- **管理員**：被擁有者指派的會員，用自己的 Email 登入。能做什麼由所屬的等級決定。

### 權限項目

一共 11 個，清單由後端的 `GET /api/permissions` 提供。

| 代碼 | 名稱 | 開放的內容 | 要先有 |
| --- | --- | --- | --- |
| `orders.view` | 看訂單列表 | 訂單編號、狀態、建立與付款時間、課程名稱、會員姓名 | |
| `orders.amount` | 看訂單金額 | 每筆訂單的金額 | `orders.view` |
| `orders.summary` | 看統計卡片 | 營業額、已付款與未付款的訂單數 | |
| `orders.update` | 改訂單狀態 | 把未付款的訂單改成已付款或已取消 | `orders.view` |
| `members.view` | 看會員列表 | 會員姓名、加入時間、訂單數 | |
| `members.email` | 看會員 Email | 會員列表與訂單上的 Email，也能用 Email 搜尋 | `orders.view` 或 `members.view` 其中一個 |
| `members.spending` | 看會員累計消費 | 每位會員已付款的總金額 | `members.view` |
| `members.write` | 新增與刪除會員 | 新增會員；刪除會員時會連同他的訂單一起刪掉 | `members.view` 與 `members.email` |
| `courses.view` | 看課程列表 | 課程名稱與是否上架 | |
| `courses.price` | 看課程價格 | 每門課程的價格 | `courses.view` |
| `courses.write` | 新增與編輯課程 | 新增課程，修改名稱、價格與上架狀態 | `courses.view` 與 `courses.price` |

設定等級時，前置條件在勾選的當下就會擋：條件沒滿足的項目不能勾，取消前置項目時會連帶取消依賴它的項目。

### 等級範本

建立等級時可以套用，跟後端在全新資料庫附的四個範例等級相同。套用後可以再調整。

| 範本 | 權限 |
| --- | --- |
| 客服 | `orders.view`、`orders.amount`、`orders.update`、`members.view`、`members.email`、`members.spending` |
| 講師 | `orders.view`、`courses.view`、`courses.price`、`courses.write` |
| 財務 | `orders.view`、`orders.amount`、`orders.summary` |
| 觀察者 | `orders.summary` |

### 權限怎麼影響畫面

登入與 `GET /api/auth/me` 會回傳 `role` 與 `permissions`，前端照這兩個欄位決定畫面。

- **選單與路由**：`app/utils/access.ts` 定義每一區需要什麼權限。沒有權限的區不會出現在選單，直接打網址會被帶到看得到的第一頁。
- **欄位**：後端對沒有權限的欄位是直接不回傳，不是回 `null`。所以型別上這些欄位是可有可無的（訂單的 `amount`、會員的 `email` 與 `totalSpent`、課程的 `price`、訂單列表的 `summary`），畫面上對應的欄位與搜尋提示會跟著消失。
- **操作**：沒有 `orders.update` 就沒有改狀態的按鈕；沒有 `courses.write` 就沒有新增與編輯課程；沒有 `members.write` 就沒有新增與刪除會員。
- **只看統計的人**（有 `orders.summary`、沒有 `orders.view`）：訂單頁只顯示三張統計卡片，數字從 `GET /api/orders/summary` 拿。
- **權限在登入後被改掉**：換等級、改等級的權限，都是對方下一個請求就生效。前端在打開頁面與切回分頁時會重新問一次權限；任何請求收到 403 也會重新問一次，畫面隨即更新，並提示「你的權限有變動，畫面已經更新」。
- **登入失效**：token 過期、管理員被拔除、密碼被改或重設，下一個請求會收到 401，前端會登出並帶回登入頁，登入後回到原本的網址。

### 幾個刻意的設計

- **管理員的密碼只在設定的當下看得到。** 系統不會寄信，所以指派或重設密碼成功後，彈窗會停在顯示登入資訊的那一步，讓擁有者複製給對方。密碼長度是 8 到 72 個字元，可以按按鈕產生一組。
- **刪除會員會連同訂單一起刪。** 營業額與訂單統計會跟著減少，而且不能復原，所以抽屜裡會先在原地確認一次。
- **管理員不能直接刪。** 要先到管理員頁拔除身分。擁有者在抽屜裡會直接看到說明、沒有刪除按鈕；其他人看不到誰是管理員，按下去由後端回 `MEMBER_IS_ADMIN`，畫面顯示後端的訊息。
- **還有人在用的等級不能刪。** 編輯等級的彈窗會說明要先把那些管理員換到別的等級。

## 串接的 API

除了登入，所有請求都帶 `Authorization: Bearer <token>`。完整規格以後端專案的文件為準，這裡只列前端用到的。

| 方法 | 路徑 | 用途 | 需要 |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | 登入 | |
| GET | `/api/auth/me` | 目前的身分與權限 | 已登入 |
| PUT | `/api/auth/password` | 管理員修改自己的密碼，成功後換發新的 token | 管理員 |
| GET | `/api/orders` | 訂單列表（`q`、`status`、`page`） | `orders.view` |
| GET | `/api/orders/summary` | 統計數字 | `orders.summary` |
| PATCH | `/api/orders/:id` | 改訂單狀態 | `orders.update` |
| GET | `/api/members` | 會員列表（`q`、`page`） | `members.view` |
| POST | `/api/members` | 新增會員 | `members.write` |
| DELETE | `/api/members/:id` | 刪除會員與他的訂單 | `members.write` |
| GET | `/api/courses` | 課程列表 | `courses.view` |
| POST | `/api/courses` | 新增課程 | `courses.write` |
| PUT | `/api/courses/:id` | 編輯課程 | `courses.write` |
| GET | `/api/permissions` | 權限項目清單 | 擁有者 |
| GET | `/api/admin-levels` | 等級列表 | 擁有者 |
| POST | `/api/admin-levels` | 新增等級 | 擁有者 |
| PUT | `/api/admin-levels/:id` | 編輯等級 | 擁有者 |
| DELETE | `/api/admin-levels/:id` | 刪除等級 | 擁有者 |
| GET | `/api/admins` | 管理員列表 | 擁有者 |
| POST | `/api/admins` | 指派管理員 | 擁有者 |
| PATCH | `/api/admins/:memberId` | 換等級或重設密碼 | 擁有者 |
| DELETE | `/api/admins/:memberId` | 拔除管理員 | 擁有者 |

### 錯誤處理

後端的錯誤格式是 `{ "error": { "code": "...", "message": "..." } }`。`app/api/http.ts` 會把它轉成 `ApiError(status, code, message)`，頁面只需要看 `code`。

| 狀態碼 | 代碼 | 前端的處理 |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | 表單送出前已經用同樣的規則檢查過；真的發生時顯示後端的訊息 |
| 401 | `INVALID_CREDENTIALS` | 登入頁顯示帳號或密碼錯誤 |
| 401 | `UNAUTHORIZED` | 登出，帶回登入頁 |
| 403 | `FORBIDDEN` | 重新取得權限並更新畫面 |
| 404 | `NOT_FOUND` | 顯示訊息 |
| 409 | `ORDER_NOT_PENDING` | 訂單已經被改過，顯示訊息 |
| 409 | `EMAIL_TAKEN` | 在 Email 欄位下方提示換一個 |
| 409 | `MEMBER_IS_ADMIN` | 提示要先拔除管理員身分 |
| 409 | `ALREADY_ADMIN` | 這位會員已經是管理員 |
| 409 | `LEVEL_NAME_TAKEN` | 提示等級名稱已經有人用 |
| 409 | `LEVEL_IN_USE` | 還有管理員在用這個等級，不能刪 |
| 連不上 | `NETWORK_ERROR` | 顯示「連不上伺服器，請確認網路後再試一次」 |

401 與 403 統一在 `app/composables/useApi.ts` 處理，頁面不用各自寫。

## 專案結構

```
app/
├── app.vue
├── api/
│   └── http.ts               打真正後端的 AdminApi 實作
├── mocks/
│   ├── server.ts             假後端：權限檢查、欄位隱藏、錯誤代碼都照後端的行為
│   └── *.json                假資料：訂單、會員、課程
├── types/
│   └── api.ts                API 的型別，以及全部 API 的介面 AdminApi
├── composables/
│   ├── useApi.ts             API 入口：依環境變數選實作，統一處理 401 與 403
│   ├── useAuth.ts            登入狀態與權限（can、isOwner），存在 localStorage
│   ├── useListQuery.ts       列表的網址狀態（搜尋、篩選、頁碼）
│   └── useToast.ts           畫面下方的提示訊息
├── utils/
│   ├── access.ts             每一區需要的權限、登入後的第一頁
│   ├── permissions.ts        權限說明、等級範本、前置條件的判斷
│   ├── password.ts           密碼規則
│   ├── format.ts             金額與日期的格式（台北時區）
│   └── tone.ts               頭像與課程色塊的配色
├── middleware/
│   └── auth.global.ts        登入與權限的路由守衛
├── layouts/
│   └── default.vue           側邊選單、標題列、手機的底部分頁列
├── pages/                    login、orders、members、courses、admins、admins/levels、no-access
├── components/               見下方
└── assets/
    ├── css/main.css          設計系統
    └── svg/                  介面圖示
docs/screenshots/             README 用的截圖
public/                       favicon、robots.txt
nuxt.config.ts
cloudflare.config.ts          部署到 Cloudflare Workers 的設定
```

元件：

| 元件 | 用途 |
| --- | --- |
| `BaseDialog` | 抽屜與彈窗的共用外殼，包住原生 `<dialog>` |
| `OrderDrawer`、`MemberDrawer` | 訂單與會員的明細抽屜 |
| `CourseModal`、`MemberModal`、`AdminModal`、`LevelModal`、`PasswordModal` | 各種新增與編輯的彈窗 |
| `PasswordField` | 密碼欄位：顯示或隱藏、產生一組密碼 |
| `SearchField` | 搜尋框，按 `/` 可以直接跳進來 |
| `AppPagination` | 分頁，窄螢幕會改成精簡版 |
| `StatusBadge` | 訂單狀態的標籤 |
| `AppAvatar` | 用姓名第一個字做的頭像 |
| `TableSkeleton`、`EmptyState` | 載入中與沒有資料的畫面 |
| `CopyButton` | 複製訂單編號、Email、密碼 |
| `AdminTabs` | 管理員與等級兩頁之間的切換 |
| `ToastHost` | 提示訊息的容器 |

## 架構說明

### 資料層：頁面只認得一個介面

```
頁面與元件
    │  useApi()
    ▼
AdminApi（app/types/api.ts）
    ├── createHttpApi   app/api/http.ts      NUXT_PUBLIC_API_BASE 有值時
    └── createMockApi   app/mocks/server.ts  留空時
```

頁面不直接呼叫 `fetch`，也不知道現在接的是真的後端還是假資料。好處是畫面可以先做完再串接，後端還沒好的功能也能先用假資料驗證流程。

`useApi()` 在每個方法外面包了一層：收到 401 就登出，收到 403 就重新取得權限。同時有好幾個請求一起收到 401 時，只會提示一次。

### 列表狀態放在網址

`useListQuery()` 負責讀寫 query。搜尋框打字停 300 毫秒才寫回網址並回到第一頁；換頁會留下瀏覽紀錄，所以瀏覽器的上一頁可以回到前一頁的列表。

### 登入狀態

登入成功後，`{ token, name, role, level, permissions }` 存在 `localStorage` 的 `course-admin.session`。
重新整理後會先用存下來的身分畫出畫面，再向後端確認一次；權限有變就更新，並把登入者帶離已經不能看的頁面。

token 是後端簽發的 JWT，效期七天。

### 權限變動時的畫面更新

版面的主要內容區用登入者的權限當 `key`。權限一變，整個頁面元件會重新建立，欄位與按鈕就會照新的權限重畫，不需要每個頁面各自監聽。

## 設計系統

全部在 `app/assets/css/main.css`，沒有用 Tailwind 或元件庫。檔案開頭的 `:root` 定義 token，後面依元件分段。

| 類別 | 內容 |
| --- | --- |
| 版面 | 深色側邊選單（`--side-bg`）、淺色畫布（`--canvas`）、浮在畫布上的白色卡片 |
| 主色 | 藍色 `--accent`（`#2e5bff`），用在主要按鈕、連結、選取狀態 |
| 狀態色 | 已付款綠色（`--paid`）、未付款橘色（`--pending`）、危險紅色（`--danger`），各有文字色與底色 |
| 圓角 | `--r-sm` 8px、`--r-md` 10px、`--r-lg` 14px、`--r-pill` |
| 字型 | 內文 Chivo 搭配 Noto Sans TC；訂單編號與金額等數字用等寬的 Chivo Mono |

響應式的斷點：

| 寬度 | 變化 |
| --- | --- |
| 960px 以上 | 側邊選單固定在左邊 |
| 959px 以下 | 側邊選單變成底部分頁列，表格變成卡片 |
| 519px 以下 | 分頁改成「第 N / M 頁」的精簡版 |

觸控裝置（`pointer: coarse`）上，按鈕與輸入框的高度會放大到 44px；系統設定了減少動態效果（`prefers-reduced-motion`）時會關掉動畫。

## 開發指南

### 後端新增 API 時

要改四個地方：

1. `app/types/api.ts`：在 `AdminApi` 加方法，補上需要的型別與錯誤代碼。
2. `app/api/http.ts`：實際發請求。
3. `app/mocks/server.ts`：假後端的對應行為，權限檢查與錯誤代碼要跟後端一致。
4. `app/composables/useApi.ts`：把新方法加進回傳的物件，才會套用 401 與 403 的處理。

### 後端新增權限項目時

1. `app/types/api.ts` 的 `Permission`。
2. `app/mocks/server.ts` 的 `PERMISSIONS`，順序與前置條件照後端。
3. `app/utils/permissions.ts` 的 `PERMISSION_DETAIL`，這是等級設定畫面上每個項目下方的說明。
4. 如果它開放的是一整區，再到 `app/utils/access.ts` 設定。

### 新增一區（選單上的一個項目）

在 `app/utils/access.ts` 的 `SECTIONS` 加一筆，選單、路由守衛、登入後落在哪一頁都會跟著生效，然後在 `app/pages` 建立對應的頁面。

### 新增圖示

把 SVG 放進 `app/assets/svg/`，用 `<SvgIcon name="檔名" />`。**新增檔案後要重啟開發伺服器**，sprite 才會重新產生。

### 文案

介面文字用台灣的繁體中文。按鈕寫出動作與對象（「刪除會員與 4 筆訂單」而不是「確定」），錯誤訊息要說出怎麼處理。

## 建置與部署

部署目標是 Cloudflare Workers 的靜態資產，跟後端一樣用 `cf` CLI。

```sh
NUXT_PUBLIC_API_BASE=https://你的後端網址 npm run deploy
```

`npm run deploy` 就是 `cf deploy`：先建置，再把靜態檔上傳。Worker 的名稱與行為設定在 `cloudflare.config.ts`。

在 Cloudflare 的 Workers Builds 連結這個 repo 時：

| 欄位 | 填什麼 |
| --- | --- |
| 部署指令 | `npm run deploy` |
| 環境變數（建置時） | `NUXT_PUBLIC_API_BASE`，值是後端的網址 |

想把建置與部署分成兩步，就用 `npm run build` 加 `npx cf deploy --prebuilt`。

部署時要注意：

- **後端網址在建置時就會寫進檔案。** 沒有設 `NUXT_PUBLIC_API_BASE` 的話，上線的會是假資料模式；換後端要重新建置。
- **子頁的網址靠「找不到檔案就回 `index.html`」運作。** 這是單頁應用，建置後只有一個 `index.html`，`/members`、`/courses` 這些網址沒有對應的檔案。`cloudflare.config.ts` 的 `assets.notFoundHandling: 'single-page-application'` 就是這個設定；拿掉它，直接開子頁的網址或在子頁重新整理都會是 404，只有從首頁點進去才正常。
- **後端要允許前端網域的跨來源請求。** 目前後端的 CORS 是全部開放。
- **要放到別的靜態主機**：靜態檔在 `.cloudflare/output/v1/workers/default/assets`，主機要自己設定同樣的退回規則。

每一頁都帶 `<meta name="robots" content="noindex, nofollow">`，請搜尋引擎不要收錄。這只是請求，不是存取控制；真正的保護是後端對每個請求驗證 token。

## 已知限制

- 沒有自動化測試，也沒有設定 lint 與型別檢查的 npm script。
- 課程只能新增與編輯，不能刪除（後端沒有這支 API）。
- 訂單不能在後台新增，狀態也只能從未付款往已付款或已取消改一次。
- 管理員的密碼由擁有者設定後自行轉交，系統不會寄信，也沒有忘記密碼的流程。
- 介面只有繁體中文。

## 相關專案

- **`thecodingpro-api-server`**：後端。API 規格與權限規則以它的 README 與下面兩份文件為準：
  - `docs/superpowers/specs/2026-12-17-admin-levels-permissions-design.md`：管理員、等級與權限
  - `docs/superpowers/specs/2026-12-18-member-create-delete-design.md`：新增與刪除會員
