# 變更紀錄

## [2026-12-24] — 首頁輪播換成 6 支新影片、熱門影片與熱門 MV 換成最新清單
- 老J 的指示：首頁輪播改放《梟雄》演唱會版、前幾天試作的 3 支 AI 短片、《陪你再出發》MV 版和演唱會版；熱門影片、熱門 MV 全部更新。
- 輪播（`src/pages/Home.tsx` 的 `HERO_VIDEOS`）依序是：《梟雄》演唱會版 → 《法天象地》→《凰焚九霄》→《玉米聯盟》→《陪你再出發》MV →《陪你再出發》演唱會版。第一支停 14.6 秒，其他各 10 秒，一圈約 65 秒。
- 右下角「正在播放」原本固定寫「唯夏 VXYA 原創 MV」，新的 3 支短片不是唯夏的 MV，改成每支自己的名稱（`label`）。
- 影片規格：1600×900、24 格、無聲、H.264，每支 2.2–3.3 MB，合計 15.1 MB。素材都用沒有字幕、角標和贊助標誌的原片剪成；《玉米聯盟》是直式影片，三段並排成橫式。太亮的 4 支壓暗 8–20%，讓上面的白字保持和舊影片一樣清楚。
- 舊的 5 支影片和封面已從 `public/videos/hero/` 移除（要用時從 git 歷史拿：`git show 800f66c:public/videos/hero/檔名`）。
- 熱門影片：兩個頻道所有破 20 萬觀看的影片，共 10 支（2026/12/24 查的公開數字），標籤改成「破 20 萬觀看作品」。熱門 MV：最新的 10 支，已經在熱門影片裡的不重複放。
- 正式站的清單存在後台，由 `server/content-migration.ts` 在啟動時換掉；只有熱門影片還是舊的那 5 支才會換，之後在後台改的內容不會被蓋掉。

## [2026-12-24] — 還原分頁或按上一頁時，不再看到改版前的內容
- 老J 回報首頁的廣告收益截圖還是舊的。主機上的內容 12/23 晚上就換好了，問題是 `/api/*` 的回應沒有標示快取規則：瀏覽器還原閒置分頁或按「上一頁」時，會直接用先前存下來的舊 JSON，沒有問主機（本機重現 2 次，都是 0 次請求）。
- `server/index.ts` 讓所有 `/api` 回應預設 `Cache-Control: no-store`。`/api/public/live-event` 自己設的 5 分鐘快取不變；圖片、JS 的快取沒動。
- 頁面 HTML 從 `no-cache` 改成 `no-store`：實測 `no-cache` 在還原分頁時一樣會拿到舊 HTML（連到舊 bundle），版面會停在改版前。代價是從外站按「上一頁」回來要重新載入；官網的外部連結都開新分頁，影響很小。
- 改這行之前就打開過的分頁，要重新整理一次才會看到新內容。

## [2026-12-23] — 兩篇部落格文章的舊課程連結換掉
- 完整課程停售後，把 57 個公開頁和 50 篇文章掃過一遍：只剩兩篇還連到舊銷售站 `ebook-sales-3680.zeabur.app`（已經 404），按鈕文字也還在介紹停售的課程。
- 《我沒出過鏡、沒有音樂背景…》改連自學版電子書；《一篇文案，6小時內 8 筆預約》改連品牌課與自學版電子書那頁。只換按鈕的連結和文字，其他內文不動，由 `server/content-migration.ts` 的 `BLOG_CONTENT_UPDATES` 在啟動時處理，內容完全相同才換。
- 直接改資料庫，不會觸發「新文章通知」信。

## [2026-12-23] — 首頁免費指南區直接到 Portaly、學員數字更新
- 首頁 `#lead-magnet`（限時免費領取）的 Email 表單拿掉，換成直接開 Portaly 免費指南商品頁的按鈕（`FreeGuideLink`，GA4 位置代號 `home_lead_magnet`）。這是照老J「免費領取直接導向 portaly 免費版的連結」的指示；上一次更新先保留了表單，這次補齊。
- 影響：官網自己的訂閱名單之後只會從部落格訂閱增加，免費指南的領取名單改在 Portaly；GA4 重要事件 `generate_lead` 也只剩部落格訂閱會送。`/api/subscribe`、寄指南的信、Notion 與 Discord 通知都沒有動，要恢復表單只要還原 `src/pages/Home.tsx` 這次的修改。
- 免費指南縮成 20 頁精華版（2026.12）：封面圖 `public/images/free-guide-cover.webp` 換成新版第 1 頁，說明文字改成 20 頁、30 天行動清單。雲端硬碟的檔案是用「管理版本」換的，連結不變，所以信件裡的下載連結不用改。
- 學員實證 6 個頻道的訂閱、影片數、最高單支觀看改成 2026/12/23 公開頁的數字；後台存過的舊句子由 `server/content-migration.ts` 整句替換，後台自己改過的不會被蓋掉。

## [2026-12-23] — 收益實證改成兩個 YouTube 頻道、作品展示頁改成唯夏官網與 MV
- 老J 的指示：移除蝦皮分潤和周邊，更新兩個頻道最新的收益數據；作品展示頁更新成唯夏的官網以及 MV。
- 首頁「真實收益實證」：只留唯夏 VXYA 和 ChillNight 兩張卡片，各放一張近 28 天收益圖和一張每月收益截圖（2026/12/23 從 YouTube Studio 截的原圖，存在 `public/images/proof/*-20261223.webp`）。卡片多三個欄位：`amountNote`（金額說明）、`desc`（補充說明）、`img2`（第二張截圖），留空就不顯示。
- 數據來源：YouTube Studio 收益分頁，近 28 天為 2026/11/25–12/22；台幣用 12/23 收盤匯率 33.096 換算。
- 同一頁其他地方的頻道數據一起更新：統計數字（雙頻道近 28 天 11 萬+、運動合輯最高觀看 93 萬+）、ChillNight 卡片（原本寫每月 2 萬+，近幾個月實際約 1.35 萬，改成 1.3 萬+）、熱門影片觀看數。活動 Banner 的 432 萬／200 萬是直播宣傳文案，沒有動。
- 作品展示頁：最上面新增「唯夏官網」區塊（內容鍵 `site`，含電腦版與手機版截圖），音樂 MV 從 4 支增加到 12 支、每張卡可填分類 `cat` 和觀看數 `views`。廣告概念片預設隱藏、內容保留，後台「作品展示管理 → AI 商業廣告 → 顯示狀態」改成顯示就會回來。
- MV 卡片的播放鈕移到右下角，不再蓋住封面上的歌名。
- `server/content-migration.ts` 增加整塊更新：內容還是當時那一版才換，後台改過的不會被蓋掉；格式讀不懂就略過，不影響開機。

## [2026-12-23] — 免費領取直接到 Portaly、換掉資料庫裡的完整課程舊文字
- 老J 的指示：免費領取直接導向 Portaly 免費版的連結。頁首、手機選單、首頁主按鈕、安心入手、頁尾橫幅、浮動條、品牌課預告、預約頁的「免費領取」都直接開 Portaly 的免費指南商品頁。官網共用元件是 `src/components/FreeGuideLink.tsx`，網址只在那裡改；點擊會送 GA4 事件 `select_promotion`（`creative_name=free_guide_portaly`，`creative_slot` 是按鈕位置）。
- 首頁 `#lead-magnet` 的 Email 表單保留：它會寫入官網訂閱名單、Notion「免費領取名單」並發 Discord 通知，要不要拿掉由老J 決定。
- 新增 `server/content-migration.ts`：啟動時把 `site_content` 裡首頁 `guarantee`、`revenueProof`、`faq` 仍提到完整課程的句子換掉。只換和舊內容完全相同的句子，所以換過就不再動作，也不會蓋掉之後在後台改的內容。

## [2026-12-23] — 完整課程（$5,888）停售，改放「AI 歌手經紀人品牌課」Coming Soon
- 老J 的指示：Portaly 的 $5,888 課程下架，官網直接改成後續的 AI 歌手經紀人品牌課 coming soon。
- 首頁「線上課程」區塊換成「品牌課預告」：新的內容鍵 `brandCourse`（後台「首頁管理 → 品牌課預告（Coming Soon）」可改）。舊的 `course` 內容鍵不再使用，資料庫裡存過的舊內容留著，不影響畫面。用新鍵的原因：正式站的 `course` 在後台存過，只改程式預設值不會生效。
- 部落格文末橫幅、對外嵌入橫幅 `/ebook-banner`：拿掉「超早鳥優惠價、限時搶購中」，改成品牌課預告＋自學版電子書。
- 工具頁拿掉完整課程的 Portaly 商品框；關於頁兩顆按鈕改成「看品牌課與電子書」；預約頁自助路線拿掉完整課程，並把寫錯的「$490 自學版」改回 $890。
- 領免費指南的信：推薦內容從完整課程改成自學版電子書。
- `server/portaly.ts` 的商品名稱表保留完整課程：停售前的訂單若退款，通知仍要認得。
- 品牌課圖片：`public/images/events/brand-course-wide.webp`、`brand-course-mobile.webp`，取自「直播活動_AI歌手經紀人_2027-01-16」的候選主視覺 B。

## [2026-12-19] — 公開活動資料接口多回副標與戰績（給賓果工具的報名區）
- `GET /api/public/live-event` 多回兩個欄位：`subtitle`（首頁活動 Banner 的說明文字）和 `stats`（戰績，`[{ value, label }]`，最多 3 個，取自後台「活動 Banner」的戰績清單，取法和首頁相同）。其餘欄位不變，鈴聲工具的活動卡不受影響。整理邏輯在 `src/lib/eventBanner.ts` 的 `toPublicLiveEvent`。
- 用途：賓果工具（bingo.oldjailab.com）頁尾原本的廣告換成 1/16 直播的報名區，老J 要它和首頁這一塊相同。它和鈴聲工具一樣讀這個接口，所以後台「首頁管理 → 活動 Banner」改文案、票價、戰績或關閉，官網、鈴聲工具、賓果工具一起變；活動結束後三邊一起消失。
- 後台「活動 Banner」的標題註明賓果工具的報名區也讀這一份。

## [2026-12-19] — 信件裡單獨一行的粗體連結會畫成按鈕
- 在後台會員信件裡，把一行文字設成連結並加粗、而且那一行只有這個連結，寄出去的信會把它畫成置中的按鈕：青綠底（`#0F8481`）、白色粗體字、圓角。樣式和老J 用 Portaly 寄的電子報按鈕相同。實作在 `server/mailer.ts` 的 `emailBodyHtml`。
- 原因：後台編輯器存檔時會把內文自帶的樣式拿掉，帶樣式的按鈕一存就變回普通文字連結。改用寫法來標記，編輯器怎麼存都不會壞。
- 連結文字本身是網址（http 開頭）的不會變按鈕；沒加粗的連結、和其他文字同一行的連結也不變。
- 同一天稍早加的「圖片的 title 寫網址就變連結」仍然可用，目前沒有信件在用（原本的報名按鈕圖已拿掉）。

## [2026-12-19] — 信件裡的圖片可以加連結（圖片的 title 寫網址）
- 後台編輯器做不出「可以點的圖片」，存檔時也會把圖片外面的連結拿掉。現在約定：圖片的 title 寫 `https://…` 開頭的網址時，寄信時這張圖會自動包成連到那個網址的連結（title 本身不會出現在信裡）。實作在 `server/mailer.ts` 的 `emailBodyHtml`，所有走這個函式的信（會員信件、後台預覽）都適用。
- 第一個用途：1/16 直播宣傳信的「點我報名」按鈕圖。圖檔做成白底、按鈕置中、和內文同寬，所以不需要另外設定對齊。
- 編輯器的「插入圖片」目前沒有填 title 的欄位，要用程式設定（`editor.chain().insertContent({type:'image', attrs:{src, alt, title}})`）。

## [2026-12-19] — 會員信件維持原本有品牌抬頭的版型
- 老J 決定：官網寄出的信一律維持原本的版型（上方有「會員電子報／老 J AI 實驗室／AI 自動化 · 工具實測 · 一人公司實戰」的抬頭）。
- 當天上午曾把沒有文章卡片的會員信件改成和 Portaly 電子報相同的白色信紙版型（commit d3a789c，部署約 10 分鐘），老J 看過兩種測試信後選擇原本的版型，已還原。之後不要再把官網信件改成 Portaly 的樣子。

## [2026-12-18] — 分享縮圖改為「AI 歌手經紀人」、公開活動資料接口
- 全站預設分享縮圖（貼連結到 LINE、Facebook、Threads 時出現的圖）改成「AI 歌手經紀人」主題：`public/og-image.jpg`（1200×630，144 KB）。`index.html`、`src/components/SEO.tsx`、`server/index.ts`（文章沒有封面時的預設圖）都改指這個檔；舊網址 `public/og-image.png` 換成同一張圖，避免舊快取還抓到舊設計。有自己封面的部落格文章不受影響。
- 縮圖用 `python scripts/generate-og-image.py` 產生（版面在 `scripts/generate-og-image.html`，背景是首頁活動 Banner 的無字主視覺，文字是網頁文字，截圖後輸出）。圖上不放日期與價格，活動結束後仍可繼續用。舊版設計的產生腳本留在 commit 1002d91。
- 新增公開接口 `GET /api/public/live-event`：回傳首頁活動 Banner 目前這一檔的宣傳資料（標題、日期、目前票價與下一階段、報名連結、主視覺），活動結束或後台關閉時只回 `{ "visible": false }`。允許跨網域讀取，給鈴聲工具等自家網站放同一檔活動的宣傳卡；整理邏輯在 `src/lib/eventBanner.ts` 的 `toPublicLiveEvent`。
- 後台「首頁管理 → 活動 Banner」的標題註明鈴聲工具的活動卡也讀這一份：改票價、文案或關閉，兩邊一起變。
- 分享縮圖各平台有快取：已分享過的網址要等平台自己重抓才會換圖。LINE 官方的清快取工具 Page Poker 已在 2025 年 6 月停用，沒有官方替代；急用時在網址後面加參數（例如 `/about?v=2`），LINE 會當成新網址重新抓。Facebook 可用 Sharing Debugger 的「再次抓取」。

## [2026-12-18] — 首頁活動 Banner（英雄區下方）
- 新增 `src/components/EventBanner.tsx`，放在首頁 Hero 與「痛點」之間。第一檔活動：1/16 直播「2027 全新職業：AI 歌手經紀人」，報名連結指向 Accupass。
- 主視覺是沒有文字的圖（OpenAI `gpt-image-2.6-sunburst` 以 Accupass 活動頁主視覺為參考重繪），標題、票價、按鈕都是網頁文字。桌機用 `public/images/events/ai-singer-manager-wide.webp`（16:9，人物在右半），手機與平板用 `ai-singer-manager-mobile.webp`（5:4）。
- 票價依 `tiers` 的起算日自動切換（超早鳥 200 → 12/23 早鳥 240 → 12/27 新年優惠 320 → 1/5 最後 9 折 360），過了 `endsAt`（1/16 21:30）整塊自動隱藏。邏輯在 `src/lib/eventBanner.ts`。
- 後台「首頁管理」新增「活動 Banner」區塊：文案、票價階段、主視覺、報名連結、顯示或隱藏都能改；下一檔活動直接換內容即可。
- Banner 顯示期間，首頁多輸出一筆 Event 結構化資料（JSON-LD）；點擊送 GA4 `select_promotion` 事件。
- 浮動的免費指南提示在活動 Banner 範圍內自動收起，不擋票價與報名按鈕。

## [2026-12-01] — 後台清單增刪排序、會員信件、Notion 連動（補記）
- 首頁、作品、關於、頁尾的清單改用共用元件 `ListEditor`（新增、刪除、上下移）；清單清空時前台區塊自動隱藏；頁尾社群連結依網址自動顯示圖示。
- 首頁免費指南區塊改用實際指南封面圖（後台可換）。
- 發布文章可選擇不寄信；寄信改成排隊逐封送出（`server/mailQueue.ts`）。
- 後台新增「會員信件」（自己寫、網誌彙整、Notion 匯入；寄測試信後由管理員按「審核通過並寄出」）與「Notion 連動」（連線與同步狀態、補同步、匯入成信件或網誌草稿）。

## [Unreleased] — 修復文章 0 收錄的真正根因：robots 封鎖 API → 前端 noindex
- GSC 即時測試實證：Googlebot 檢索/擷取皆成功，但頁面被「noindex」排除。因果鏈＝robots.txt `Disallow: /api/` → Googlebot 渲染時 React 抓不到 `/api/blog/:slug` → 進「文章載入失敗」狀態 → `<SEO noindex>` 蓋掉伺服器注入的正確 meta → Google 拒收（noindex 5 頁）並連帶降低整個 /blog/ 的爬取意願（已找到未索引 35 頁）。
- 修復：robots.txt 改為只封 `/api/admin/`、`/api/auth/`，開放公開 GET API；BlogPost 載入失敗狀態移除 noindex（保留 SSR meta）。404 狀態的 noindex 保留（與伺服器 404 一致）。

## [Unreleased] — 部落格網址英文化 + SEO 收錄修復
- **slug 英文化**：新文章 slug 一律 ASCII（`slugifyAscii`，中文移除）；後台 slug 欄位加「從標題抽英文」按鈕與網址預覽提示，發布前未填英文 slug 會確認。
- **既有 35 篇中文網址自動遷移**：新增 `server/slug-migration.ts`，啟動時依對照表把中文 slug 改為英文（如 `用-autoip-做-ai-對嘴-mv-…` → `autoip-ai-lip-sync-mv-tutorial`），對照表未涵蓋者自動以標題英數字英文化；全程 idempotent。
- **舊網址 301 轉址**：新增 `slug_redirects` 表；頁面層（SPA catch-all）與 `/api/blog/:slug` 都支援舊 slug → 新 slug；後台改 slug 也會自動記錄轉址並攤平轉址鏈。
- **SEO 收錄修復**（Google 原本 0 篇文章被收錄）：
  - sitemap `<loc>`、llms.txt、訂閱通知信網址改為 RFC-3986 百分比編碼（原本中文直出不符 sitemap 規範）。
  - `/works` 補上專屬 SEO（原 canonical 誤指首頁，導致無法獨立收錄）。
  - `/blog` 列表頁 SSR 注入全部文章純 HTML 連結（爬蟲不執行 JS 也能發現每篇文章）。
  - 不存在的文章/路由回 404（原本全部 200 soft-404）；尾斜線 301 正規化。
  - `oldjailab.com` → `www.oldjailab.com` 301（原本兩網域各自 200 造成重複內容）；`app.set('trust proxy', true)`。
- 修正文章頁分頁標題品牌名重複（`— 老J AI 實驗室 | 老J AI 實驗室`）。
- 部署後待辦：到 Google Search Console 重新提交 sitemap 並對重點文章「要求建立索引」。

## [Unreleased] — 作品展示頁全面後台化
- 新增後台「作品展示管理」分頁（排在「首頁管理」後）：可改 `/works` 頁的 Hero、AI 商業廣告/MV/虛擬人物三組作品卡片、服務報價（分類＋巢狀級距）、底部 CTA。
- `/works` 內容抽離至 `src/content/worksDefaults.ts`，Works.tsx 改讀 `/api/content/works`（未存過用預設值）。
- 作品卡片影片 ID 走 `ytId()` 自動清洗（貼整條網址/帶時間戳也能顯示縮圖）；卡片 mode 欄位控制顯示（空=一般 / short=直式裁切 / blur=直式模糊填邊）。
- 報價分類圖示改用字串 key（Film/Music/Sparkles/Clock）對應元件；新增 `WorksContentTab` 專屬巢狀報價編輯器。
- 後端零改動（`/api/content/:page` 與 `/api/admin/content/:page/:section` 本為通用）。

## [Unreleased] — 首頁作品區塊連貫化
- 首頁「實戰作品」區（`#vxya-works`：熱門影片/熱門MV/串流）從原本夾在 guarantee 之後，移到緊接「代表作品·原創音樂」(`#works`) 下方，讓兩個作品展示區連貫。順序變為 works → vxya-works → channels → …。

## [Unreleased] — 作品展示分頁 + 接案服務
- 新增 `/works` 作品展示頁（導覽列第二位）：① AI 商業廣告概念片（6 支）② AI 音樂 MV（唯夏作品）③ 虛擬人物/代言人（含會員頻道感謝影片）。
- 「服務與報價」區：商業廣告/MV/虛擬人物/短影音 四類方案與參考價 + 報價邏輯；CTA 導向 /contact 委託詢價。
- 合作洽談頁：服務類型新增「委託製作」四項（廣告/MV/虛擬人物/短影音），hero 加「先看作品與報價」連結。
- 廣告作品已上架 YouTube，卡片改用 YT 縮圖 + 點擊連到影片（解決原檔刪除的低畫質封面問題）；`public/ad-posters/` 封面圖改為備用。

## [Unreleased] — 首頁唯夏 VXYA 作品展示
- 首頁新增「作品展示」區（`#vxya-works`，位於保證區與領取表單之間）：① 熱門影片（觀看數 Top 5、皆破萬，資料取自 Studio 觀看數排序）② 熱門 MV（5 支精選）③ 串流平台收聽（DistroKid hyperfollow 5 首）。
- 影片卡用 YouTube 縮圖（i.ytimg.com/vi/ID）+ hover 播放鍵；串流卡為紫桃漸層 → 連到 DistroKid 各平台。

## [Unreleased] — 官網自建預約系統
- 新增 `/booking` 預約頁（後端直接提供 `server/booking.html`）：訪客選台灣時段（週一～五 14:00–21:00、30 分鐘一場、未來 14 天）→ 填稱呼/Email/主題 → 送出。
- `GET /api/booking/slots` 產生可預約時段（已排除被約走與過早的時段，台灣時區運算，不依賴伺服器本地 TZ）；`POST /api/booking` 寫入 SQLite `bookings`（slot_iso UNIQUE 防重複）。
- 送出後：寫入 Notion「📞 通話預約」DB ＋ Discord 通知 ＋ 寄 `.ics` 日曆邀請信給雙方（Gmail 可直接加入 Google 日曆，零 Google Cloud 設定）。
- 新檔：`server/booking.ts`（時段/ICS）、`server/booking.html`（預約頁）。
- 預約頁加「需求分流」第一步篩選預算：「預算有限/自學」→ 導去免費指南＋$490 自學版（不占通話時段）；「課程/顧問」「IP/品牌合作」→ 才開放挑時段；分類會標進 Notion/Discord/信的主題。
- 合作洽談頁（`/contact`）表單上方加「📞 預約諮詢通話」按鈕，連到 `/booking`。

## [Unreleased] — Discord 名單通知
- 有人領取免費指南／訂閱（`/api/subscribe`）時，除寫入 Notion 名單外，同步發 Discord webhook 通知（新檔 `server/discord.ts`，env `DISCORD_WEBHOOK_URL`）。
- 注意：Discord 走 Cloudflare 會擋預設程式 UA 回 403，通知請求帶正常 User-Agent；未設環境變數時靜默略過、不影響主流程。

## [2026-06-02] — Email 深色模式、Notion 名單分流、表單精簡

### Email 深色模式修正（commit 3b1cce6）
- 免費指南交付信強制淺色配色，避免 iPhone（Apple Mail）深色模式反轉白底
- 加 `<meta name="supported-color-schemes" content="light">`、`:root{color-scheme:only light}`
  與 `@media (prefers-color-scheme:dark)` 媒體查詢；`<body>` 補 `color-scheme:only light`

### Notion 名單改寫入「課程銷售名單」三表（commit 3b1cce6 官網 / 73d9f97 銷售站）
- 新建母分類頁「🎓 課程銷售名單」，下含三張各自獨立的表：
  - 免費領取名單（官網 `/api/subscribe` + 銷售站 `/api/portaly-lead` 共用，以「來源」區分）
  - $490 自學版訂單（銷售站 `bank-order` plan=self）
  - $3,888 完整版訂單（銷售站 `bank-order` plan=full/upgrade）
- 名單與訂單 schema 對齊：統一加「時間」屬性；移除舊「方案/興趣分群/備註」欄位
- 官網 `NOTION_SUBSCRIBERS_DB_ID` 指向新「免費領取名單」，日期屬性「訂閱時間」→「時間」

### 免費指南表單精簡（commit b73b111）
- 移除「聯絡電話」欄位；改為「稱呼（必填）＋ Email（必填）」
- 前端加 Email 格式檢查；`/api/subscribe` 後端 Email 改為必填（移除電話擇一/純電話分支）

### 部署備註
- 以上皆經 `develop → main`（快轉，非 force）部署
- 部署時再次遇 Zeabur「映像拉取失敗（ImagePull）」；Zeabur 客服確認為映像 registry 下載映像層的
  上游網路短暫逾時、與程式/主機無關，資料磁碟（獨立 volume）不受影響，重新部署即可恢復

## [2026-06-01] — 品牌音樂化改版上線

### SEO 修復（commit 6d62d52）
- 文章頁 SSR：catch-all 對 `/blog/:slug` 的 slug 先 `decodeURIComponent` 再查 DB
  - 修正：中文 slug 文章原本 `req.path` 為百分比編碼、對不上 DB → 退回空殼、無 SSR meta/內文/Article JSON-LD
  - 修正後文章頁有正確 `<title>`、描述、og:type=article、BlogPosting 結構化資料、`<noscript>` 內文
- 移除靜態 `public/sitemap.xml`，改用既有的動態 `/sitemap.xml` 路由（含全部已發布文章，目前 37 篇）
- 已於 Google Search Console 重新提交 `https://www.oldjailab.com/sitemap.xml`

### 關於頁簡介（commit 72fa6ad，程式碼預設層）
- 標題/自介：「操盤百億的零售高管」→「操盤管理 12 間門市」；移除「營收上億/百億」字樣
- 時間軸頻道起始年改為 2025

### 後台 DB 內容更新為「AI 音樂頻道」定位（透過後台內容管理）
- 首頁：Hero、Lead Magnet、熱門工具區塊、數據統計、底部 CTA 全部換成音樂頻道新文案
  - Hero 標題「不露臉、不唱歌、不懂樂理 / 用 AI 打造會自動賺錢的音樂頻道」
  - 數據改為 30 天開通營利 / 月被動分潤 2 萬+ / 單曲最高觀看 3 萬+
  - 移除 Hero 照片標章「AI 變現實戰家」（photoBadge 清空）
- 關於頁 intro：角色改「AI 音樂頻道變現實戰家」、標題與三段自介更新；頭像改用 `/images/hero-profile.jpg`（工作室新照）

### 首頁精簡（commit 6321a97）
- 照片標章改為「僅在有文字時渲染」，避免 photoBadge 為空時殘留白色小點
- 移除「最新文章」區塊
- 移除「用 AI 打造你的第一個被動收入」電子書 Banner
- 移除「免費 AI 工具箱」區塊

### 部署備註
- 以上皆經 `develop → main`（快轉，非 force）部署，Zeabur 自動建置
- `6321a97` 部署時遇 Zeabur「映像拉取失敗（ImagePull）」平台暫時性故障；本機 build 正常，重新部署即恢復

## [Unreleased]
- 初始化三層環境架構 (develop/staging/production)
- 建立 /doc/ AI 文件結構
