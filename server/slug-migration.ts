import type Database from 'better-sqlite3';

/**
 * 部落格網址（slug）英文化遷移
 *
 * 背景：舊版 slug 直接沿用中文標題，網址分享時會變成超長的百分比編碼亂碼，
 * sitemap 也因未編碼的中文 URL 不符合 sitemaps.org 規範。
 * 此模組在伺服器啟動時執行：
 *   1. 建立 slug_redirects 表（舊網址 301 轉新網址，避免外部連結失效）
 *   2. 將既有文章的中文 slug 換成對照表中的英文 slug
 *   3. 對照表沒涵蓋的非 ASCII slug，自動以標題英文字＋文章 id 產生
 * 全程 idempotent，重複啟動不會重複改名。
 */

/** 把標題轉成 ASCII-only slug（僅保留英數，其他一律轉為 -） */
export function slugifyAscii(input: string): string {
  return (input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80)
    .replace(/(^-|-$)/g, '');
}

/** 既有文章的中文 slug → SEO 友善英文 slug 對照表（鍵 = 目前資料庫中的 slug） */
const SLUG_RENAMES: Record<string, string> = {
  '用-autoip-做-ai-對嘴-mv-影片-3-步驟讓任何人物開口唱歌-三支-mv-實測全紀錄': 'autoip-ai-lip-sync-mv-tutorial',
  '兩天做出一支-ai-mv-我用-autoip-讓楊貴妃親自開口講話-貴妃手記-製作全紀錄': 'autoip-ai-mv-yang-guifei-case-study',
  '80-的人拒用-ai-剩下的-20-正在吃掉所有機會': 'ai-adoption-80-20-opportunity',
  '企業導入自動化不踩雷-5-步上手框架': 'business-automation-5-step-framework',
  'ai-寫程式時代來臨-一人公司如何用-ai-取代工程師-省下每月-10-萬開發費': 'ai-coding-solo-business-save-dev-costs',
  'mit-研究揭露-ai-搶不走你的工作-但這件事會': 'mit-study-ai-wont-take-your-job',
  '我怎麼用-discord-claude-一鍵完成-找靈感-寫文章-生輪播圖的全自動內容流水線': 'discord-claude-auto-content-pipeline',
  '不會設計也沒關係-用-claude-5-步驟做出質感-ig-輪播圖': 'claude-ig-carousel-5-steps',
  'ai-代理人系統大公開-claude-code-外洩事件教我的-3-件事': 'claude-code-leak-3-lessons',
  '為什麼你的-chatgpt-老是說你想聽的話-ai-諂媚問題實測與破解指南': 'chatgpt-sycophancy-fix-guide',
  'mcp-是什麼-讓-ai-直接操控你的電腦-資料庫與-api-的遊戲規則改變者': 'what-is-mcp-model-context-protocol',
  '一人公司-12-個-ai-員工-多代理人系統實戰教學-月成本不到-nt-800': 'solo-business-12-ai-agents-nt800',
  'google-ai-studio-api-key-申請完整教學-免費額度-計費方式與-google-cloud-抵免說明-2026最新': 'google-ai-studio-api-key-guide-2026',
  '一篇文案-6小時內-8-筆預約-ai-幫我診斷行銷文案後發生的事': 'ai-copywriting-8-bookings-in-6-hours',
  '我沒出過鏡-沒有音樂背景-靠-suno-ai-打造每月自動進帳的-youtube-頻道': 'suno-ai-faceless-youtube-channel',
  '研究資料不再花-3-小時-perplexity-ai-讓你-5-分鐘搞定競品分析': 'perplexity-ai-competitor-analysis',
  'autoip-免費會員必試功能-圖片混合做電商圖-ai-對嘴影片完整教學': 'autoip-free-features-tutorial',
  'ai-從來不是捷徑-它是你人生經驗的放大器': 'ai-amplifies-your-experience',
  '我研究了四個-ai-影片創作工具-autoip-heygen-kling-ai-即夢-ai-完整評比': 'ai-video-tools-comparison-2026',
  '想把-youtube-歌曲變成-iphone-鈴聲-我用-vibe-coding-做了一個免費轉換小工具': 'youtube-to-iphone-ringtone-tool',
  '每天查農民曆查到煩-我用-vibe-coding-做了一個免費線上農民曆小工具': 'free-online-lunar-calendar-tool',
  '長網址貼出去醜到不想分享-我用-vibe-coding-做了一個免費縮短網址小工具': 'free-url-shortener-vibe-coding',
  'ai-新手必看-那些你常聽到卻看不懂的專有名詞全解析': 'ai-glossary-for-beginners',
  '老闆最怕的就是知道短影音重要但又沒人拍': 'short-video-solution-for-business',
  '用-ai-打造自己的虛擬分身': 'create-your-ai-avatar',
  '2026-用-ai-賺錢的-5-種方法': '5-ways-make-money-with-ai-2026',
  '開完會什麼都忘-我用-vibe-coding-打造的免費會議錄音神器-邊錄邊出逐字稿': 'free-meeting-recorder-transcript-tool',
  '大樂透不再靠直覺亂選-我用-vibe-coding-打造的免費大樂透-ai-預測器-4-大策略秒出推薦號碼': 'lotto-ai-predictor-tool',
  '小吃店老闆不用再手寫單-我用-vibe-coding-做的免費掃碼點餐系統-streetorder': 'streetorder-qr-ordering-system',
  '選號不再靠感覺-我用-vibe-coding-做的今彩539-ai-預測器-4-大策略秒出推薦號碼': 'taiwan-539-ai-predictor-tool',
  '單週-80-萬瀏覽-6-萬人同時上線-我用-vibe-coding-打造的賓果賓果-ai-預測器爆紅始末': 'bingo-ai-predictor-viral-story',
  'chatgpt-問不好-26-個-ai-技巧讓你秒變提示詞高手-jay-ai-tips-完整評測': '26-ai-prompt-tips-review',
  '月底不再心慌-我用-vibe-coding-打造的免費記帳-app-keepdairy': 'keepdairy-free-expense-tracker',
  '免費算命不用排隊-我用-vibe-coding-打造的命運星盤工具': 'free-fortune-telling-astrolabe-tool',
  '用-ai-秒出專業人像提示詞-我用-vibe-coding-打造的免費工具': 'ai-portrait-prompt-generator-tool',
};

/** 是否含非 ASCII 字元（中文 slug 判斷） */
function hasNonAscii(s: string): boolean {
  return /[^\x20-\x7e]/.test(s);
}

/**
 * 記錄一次 slug 改名：寫入轉址表並修正既有轉址鏈
 * （a→b 之後又 b→c 時，把 a 直接指向 c，避免多段 301）
 */
export function recordSlugChange(db: Database.Database, oldSlug: string, newSlug: string): void {
  if (!oldSlug || !newSlug || oldSlug === newSlug) return;
  db.prepare('INSERT OR REPLACE INTO slug_redirects (old_slug, new_slug) VALUES (?, ?)').run(oldSlug, newSlug);
  // 原本指向 oldSlug 的轉址全部改指 newSlug（攤平轉址鏈）
  db.prepare('UPDATE slug_redirects SET new_slug = ? WHERE new_slug = ?').run(newSlug, oldSlug);
  // 若新 slug 曾是別篇的舊 slug，移除自我轉址
  db.prepare('DELETE FROM slug_redirects WHERE old_slug = new_slug').run();
}

/** 查詢舊 slug 對應的新 slug（無轉址時回傳 null） */
export function resolveSlugRedirect(db: Database.Database, slug: string): string | null {
  const row = db.prepare('SELECT new_slug FROM slug_redirects WHERE old_slug = ?').get(slug) as { new_slug: string } | undefined;
  return row?.new_slug ?? null;
}

/** 啟動時執行：建表 + 套用對照表 + 掃除殘餘中文 slug */
export function runSlugMigration(db: Database.Database): void {
  db.exec(`CREATE TABLE IF NOT EXISTS slug_redirects (
    old_slug TEXT PRIMARY KEY,
    new_slug TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', '+8 hours'))
  )`);

  const findBySlug = db.prepare('SELECT id FROM blog_posts WHERE slug = ?');
  const updateSlug = db.prepare('UPDATE blog_posts SET slug = ? WHERE id = ?');
  let renamed = 0;

  // 1. 套用人工對照表
  for (const [oldSlug, newSlug] of Object.entries(SLUG_RENAMES)) {
    const post = findBySlug.get(oldSlug) as { id: number } | undefined;
    if (!post) continue; // 已改名或不存在
    const taken = findBySlug.get(newSlug) as { id: number } | undefined;
    if (taken) {
      console.warn(`[slug-migration] 略過 ${oldSlug} → ${newSlug}（目標 slug 已被使用）`);
      continue;
    }
    updateSlug.run(newSlug, post.id);
    recordSlugChange(db, oldSlug, newSlug);
    renamed++;
  }

  // 2. 掃除對照表沒涵蓋的中文 slug（防呆：任何殘留一律英文化）
  const leftovers = db.prepare('SELECT id, slug, title FROM blog_posts').all() as Array<{ id: number; slug: string; title: string }>;
  for (const post of leftovers) {
    if (!hasNonAscii(post.slug)) continue;
    let base = slugifyAscii(post.title);
    if (base.length < 3) base = 'post';
    let candidate = base;
    if (findBySlug.get(candidate)) candidate = `${base}-${post.id}`.slice(0, 80);
    updateSlug.run(candidate, post.id);
    recordSlugChange(db, post.slug, candidate);
    renamed++;
    console.log(`[slug-migration] 自動英文化：${post.slug} → ${candidate}`);
  }

  if (renamed > 0) console.log(`[slug-migration] 完成，共改名 ${renamed} 篇文章（舊網址已建立 301 轉址）`);
}
