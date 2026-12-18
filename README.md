# 課程後台

線上課程的後台：登入、訂單、會員、課程，以及管理員與權限。
後端是另一個專案 `thecodingpro-api-server`，API 清單與權限規則以它的 README 與
`docs/superpowers/specs/2026-12-17-admin-levels-permissions-design.md` 為準。

## 本機啟動

```sh
npm install
cp .env.example .env   # 設定後端網址
npm run dev            # http://localhost:3000
```

`.env` 的 `NUXT_PUBLIC_API_BASE` 決定資料從哪裡來：

| 值 | 資料來源 | 登入帳號 |
| --- | --- | --- |
| 後端網址，例如 `http://localhost:5173` | 真正的後端，要先在 `thecodingpro-api-server` 跑 `npm run dev` | 擁有者帳號設定在後端的 `cloudflare.config.ts` 與 `.dev.vars`；管理員用自己的 Email 與擁有者設定的密碼 |
| 留空 | `app/mocks` 的假資料，只存在記憶體，重新整理就還原 | 登入頁會列出擁有者與四種等級的測試帳號，點一下就填入 |

想臨時用假資料看畫面，不用改 `.env`：`NUXT_PUBLIC_API_BASE= npm run dev`。

## 指令

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 啟動開發伺服器 |
| `npm run generate` | 產生靜態檔到 `.output/public`，整站只跑在瀏覽器（`ssr: false`）。後端網址在建置時就會寫進去 |
| `npm run preview` | 預覽建置結果 |

## 頁面

| 路由 | 內容 | 誰看得到 |
| --- | --- | --- |
| `/login` | Email 與密碼登入；未登入時開任何頁面都會先到這裡，登入後回到原本的網址 | 所有人 |
| `/orders` | 三格數字、搜尋、狀態篩選、訂單列表；點一列開右側抽屜，未付款訂單可改成已付款或已取消 | `orders.view` 或 `orders.summary` |
| `/members` | 搜尋、會員列表；點一列開抽屜看這位會員的訂單。有 `members.write` 的人可以新增會員，也能在抽屜刪除會員；擁有者可以在抽屜直接把會員指派成管理員 | `members.view` |
| `/courses` | 課程列表；新增與編輯共用一個彈窗 | `courses.view` |
| `/admins` | 管理員列表；指派、換等級、重設密碼、拔除 | 擁有者 |
| `/admins/levels` | 等級與權限；新增、編輯、刪除等級，勾選每個等級的權限 | 擁有者 |
| `/no-access` | 等級一個權限都沒勾的人登入後看到的說明 | 沒有任何權限的管理員 |

搜尋、篩選、頁碼、開著的抽屜都記在網址上，重新整理或把網址貼給別人會看到同一個畫面。

## 權限怎麼影響畫面

身分有兩種：**擁有者**（全部權限，只有他能管理管理員與等級）與**管理員**（被指派的會員，權限來自所屬的等級）。
登入與 `GET /api/auth/me` 會回傳 `role` 與 `permissions`，前端照這兩個欄位決定畫面：

- **選單與路由**：`app/utils/access.ts` 定義每一區需要什麼權限。沒有權限的區不會出現在選單，直接打網址會被帶到看得到的第一頁。
- **欄位**：後端對沒有權限的欄位是「直接不回傳」，所以型別上這些欄位是可有可無的（`amount`、`email`、`totalSpent`、`price`、`summary`），畫面上對應的欄位、搜尋提示與按鈕會跟著消失。
- **操作**：沒有 `orders.update` 就沒有改狀態的按鈕；沒有 `courses.write` 就沒有新增與編輯課程；沒有 `members.write` 就沒有新增與刪除會員。
- **只看統計的人**（有 `orders.summary`、沒有 `orders.view`）：訂單頁只顯示三張數字卡，數字從 `GET /api/orders/summary` 拿。
- **權限在登入後被改掉**：換等級、改等級的權限都是對方下一個請求就生效。前端在打開或切回分頁時會重新問一次權限；任何請求收到 403 也會重新問一次，畫面隨即更新。
- **401**：token 過期、被拔除、密碼被改或重設，都會登出並帶回登入頁。

設定等級時，權限的前置條件（例如「看訂單金額」要先有「看訂單列表」）在勾選時就會擋：條件沒滿足的項目不能勾，取消前置項目時會連帶取消依賴它的項目。後端存檔時不會自動補勾。

刪除會員會連同他所有的訂單一起刪掉，而且不能復原，營業額與訂單統計會跟著減少，所以抽屜裡會先在原地確認一次，並寫出會一起刪掉幾筆訂單。
會員是管理員時不能刪，要先到管理員頁拔除（後端回 409 `MEMBER_IS_ADMIN`）。規格見後端的 `docs/superpowers/specs/2026-12-18-member-create-delete-design.md`。

管理員的密碼只在設定的當下看得到，系統不會寄信，所以指派或重設密碼成功後，彈窗會停在顯示登入資訊的那一步，讓擁有者複製給對方。

## 結構

```
app/types/api.ts            API 的型別，以及全部 API 的介面 AdminApi
app/api/http.ts             打真正後端的 AdminApi 實作
app/mocks/                  假資料與假後端（行為照後端實作，含等級、管理員與權限）
app/composables/useApi.ts   API 入口：依 NUXT_PUBLIC_API_BASE 選實作，統一處理 401 與 403
app/composables/useAuth.ts  登入狀態與權限（can、isOwner），存在 localStorage
app/composables/useListQuery.ts  列表的網址狀態（搜尋、篩選、頁碼）
app/utils/access.ts         每一區需要的權限、登入後的第一頁
app/utils/permissions.ts    權限說明、等級範本、前置條件的判斷
app/middleware/auth.global.ts    登入與權限的路由守衛
app/components/             BaseDialog（抽屜與彈窗）、MemberModal、AdminModal、LevelModal、PasswordModal、分頁、搜尋框等
app/pages/                  login、orders、members、courses、admins、admins/levels、no-access
app/assets/css/main.css     設計系統：顏色、間距、按鈕、表格、抽屜
app/assets/svg/             介面圖示，由 nuxt-svg-sprite-icon 產生 sprite（新增圖示後要重啟開發伺服器）
```

頁面只認得 `AdminApi` 這個介面。後端新增 API 時，要同時改三個地方：`app/types/api.ts` 的介面、`app/api/http.ts`、`app/mocks/server.ts`。
