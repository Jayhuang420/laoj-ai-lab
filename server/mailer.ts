import nodemailer from 'nodemailer';
import crypto from 'crypto';
import 'dotenv/config';

// 取消訂閱連結（與 server/index.ts 的 unsubToken 使用相同密鑰推導，確保 token 一致）
function unsubToken(email: string): string {
  const secret = process.env.UNSUB_SECRET || crypto.createHash('sha256').update(process.env.SMTP_PASS || 'laoj-unsub-secret').digest('hex');
  return crypto.createHmac('sha256', secret).update(email.toLowerCase()).digest('hex').slice(0, 24);
}
function unsubUrl(email: string): string {
  const base = (process.env.APP_URL || 'https://www.oldjailab.com').replace(/\/$/, '');
  return `${base}/api/unsubscribe?e=${encodeURIComponent(email)}&t=${unsubToken(email)}`;
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Email-safe section title using <table> instead of flexbox
const sectionTitle = (num: string, text: string) =>
  `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-bottom:14px"><tr>
    <td width="38" valign="top" style="width:38px;padding-right:10px">
      <span class="sec-num" style="display:inline-block;width:28px;height:28px;background:#1e3a8a;color:#ffffff;font-size:12px;font-weight:700;border-radius:8px;text-align:center;line-height:28px;font-family:Arial,sans-serif">${num}</span>
    </td>
    <td valign="middle">
      <strong class="sec-title" style="font-size:18px;font-weight:800;color:#0f172a;line-height:1.4">${text}</strong>
    </td>
  </tr></table>`;

// Email-safe step item using <table> instead of flexbox
const step = (letter: string, title: string, body: string) =>
  `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-bottom:20px"><tr>
    <td width="46" valign="top" style="width:46px;padding-right:14px">
      <span class="step-num" style="display:inline-block;width:32px;height:32px;background:#1e3a8a;color:#ffffff;font-size:13px;font-weight:700;border-radius:50%;text-align:center;line-height:32px;font-family:Arial,sans-serif">${letter}</span>
    </td>
    <td valign="top">
      <div class="step-title" style="font-weight:700;font-size:14px;color:#0f172a;margin-bottom:6px">${title}</div>
      <div class="step-body" style="font-size:13px;color:#374151;line-height:1.7">${body}</div>
    </td>
  </tr></table>`;

function ebookHtml(email: string, name?: string): string {
  const appUrl = process.env.APP_URL || 'https://www.oldjailab.com';
  const pdfUrl = process.env.GUIDE_PDF_URL || 'https://drive.google.com/file/d/1D2yNb2tlZOjcF3WkVcoICGLi5ALom11l/view?usp=sharing';
  const courseUrl = 'https://ebook.oldjailab.com/';
  const unsub = unsubUrl(email);
  const greetName = (name && name.trim()) ? name.trim() : '';
  return `<!DOCTYPE html>
<html lang="zh-TW"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="color-scheme" content="light"/><meta name="supported-color-schemes" content="light"/><title>《2026 不露臉 AI 音樂頻道變現指南》</title><style>:root{color-scheme:only light;supported-color-schemes:only light;}@media (prefers-color-scheme:dark){body,table,td,div,h1,p,span{color-scheme:only light !important;}}</style></head>
<body style="margin:0;background:#f0f4f8;color-scheme:only light;font-family:'Helvetica Neue',Arial,'PingFang TC','Microsoft JhengHei',sans-serif;color:#1a1a1a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:32px 0;"><tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 40px rgba(0,0,0,.08);">
      <tr><td style="background:linear-gradient(135deg,#160F33,#6D28D9);padding:36px 40px;text-align:center;">
        <div style="color:#F0ABFC;font-size:12px;font-weight:700;letter-spacing:2px;">老 J AI 實驗室 · 免費指南</div>
        <h1 style="color:#ffffff;font-size:23px;margin:10px 0 0;line-height:1.4;">你的免費指南到了 🎁</h1>
        <div style="color:#D9CFF0;font-size:14px;margin-top:8px;">《2026 不露臉 AI 音樂頻道變現指南》</div>
      </td></tr>
      <tr><td style="padding:34px 40px;">
        <p style="font-size:15px;line-height:1.9;color:#374151;margin:0 0 8px;">嗨${greetName}，謝謝你的訂閱！這份指南帶你看懂——不露臉、不唱歌、不懂樂理，也能用 AI 做音樂頻道，從 0 訂閱到開通 YouTube 營利的整條路。</p>
        <div style="text-align:center;margin:26px 0 18px;">
          <a href="${pdfUrl}" style="display:inline-block;background:linear-gradient(135deg,#7C3AED,#D946EF);color:#ffffff;font-weight:700;font-size:16px;text-decoration:none;padding:16px 42px;border-radius:100px;">📥 下載免費指南 PDF</a>
        </div>
        <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7FF;border:1px solid #EDE6FB;border-radius:12px;"><tr><td style="padding:20px 22px;">
          <div style="font-size:13px;font-weight:700;color:#6D28D9;margin-bottom:8px;">這份指南包含</div>
          <div style="font-size:14px;color:#374151;line-height:2;">✓ 不露臉 AI 音樂頻道的完整變現路徑圖<br/>✓ Suno 出歌、選題與封面 / MV 視覺製作重點<br/>✓ 30 天從 0 到開通 YouTube 營利的行動清單</div>
        </td></tr></table>
        <table width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eee;margin-top:26px;"><tr><td style="padding-top:24px;text-align:center;">
          <div style="font-size:13px;color:#9ca3af;margin-bottom:6px;">想直接照做、少走彎路？</div>
          <div style="font-size:17px;font-weight:700;color:#1a1a1a;margin-bottom:14px;">完整課程：用 AI 打造你的第一個音樂頻道被動收入</div>
          <a href="${courseUrl}" style="display:inline-block;border:1.5px solid #6D28D9;color:#6D28D9;font-weight:700;font-size:14px;text-decoration:none;padding:11px 28px;border-radius:100px;">看課程完整內容 &rarr;</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="background:#0E0A1F;padding:22px 40px;text-align:center;">
        <div style="color:#A99FC4;font-size:12px;line-height:1.8;">你收到這封信，是因為你在 <a href="${appUrl}" style="color:#F0ABFC;text-decoration:none;">老 J AI 實驗室</a> 領取了免費指南。我們承諾不發送垃圾訊息。<br/>&copy; ${new Date().getFullYear()} 老 J AI 實驗室　·　<a href="${unsub}" style="color:#C9BEEA;text-decoration:underline;">取消訂閱</a></div>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

// 舊版《2026 AI 變現全景地圖》信件 — 已停用，保留備查
function ebookHtml_legacy(email: string): string {
  const appUrl = process.env.APP_URL || 'https://www.oldjailab.com';
  return `<!DOCTYPE html>
<html lang="zh-TW" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="color-scheme" content="light"/>
<meta name="supported-color-schemes" content="light"/>
<title>《2026 AI 變現全景地圖》</title>
<style>
  :root{color-scheme:light;}
  *{margin:0;padding:0;box-sizing:border-box;}
  body{background:#f0f4f8;font-family:'Helvetica Neue',Arial,'PingFang TC','Microsoft JhengHei',sans-serif;color:#1a1a1a;}
  .wrap{max-width:680px;margin:32px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 40px rgba(0,0,0,.08);}
  .cover{background:#ffffff;border-top:4px solid #1e3a8a;border-bottom:1px solid #e2e8f0;padding:56px 40px 48px;text-align:center;}
  .cover-badge{display:inline-block;background:#dbeafe;color:#1e3a8a;font-size:11px;font-weight:700;letter-spacing:2px;padding:6px 14px;border-radius:100px;margin-bottom:24px;text-transform:uppercase;}
  .cover-title{color:#0f172a;font-size:32px;font-weight:800;line-height:1.2;margin-bottom:10px;}
  .cover-sub{color:#475569;font-size:15px;margin-bottom:32px;}
  .cover-divider{width:48px;height:3px;background:linear-gradient(90deg,#1e3a8a,#3b82f6);border-radius:2px;margin:0 auto 28px;}
  .cover-meta{color:#94a3b8;font-size:12px;}
  .body{padding:40px;background:#ffffff;}
  .greeting{font-size:15px;color:#374151;margin-bottom:28px;line-height:1.7;}
  .greeting strong{color:#1e3a8a;}
  .section{margin-bottom:36px;}
  .section-body{font-size:14px;color:#374151;line-height:1.8;}
  .box{background:#f0f6ff;border-left:4px solid #1e3a8a;border-radius:0 10px 10px 0;padding:16px 20px;margin:16px 0;}
  .box-title{font-weight:700;color:#1e3a8a;margin-bottom:8px;font-size:13px;}
  .tool-item{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:10px;}
  .tool-name{font-weight:700;font-size:13px;color:#0f172a;margin-bottom:3px;}
  .tool-desc{font-size:11px;color:#64748b;}
  .tool-tag{display:inline-block;background:#dbeafe;color:#1e3a8a;font-size:10px;font-weight:600;padding:2px 8px;border-radius:100px;margin-top:6px;}
  .strategy{background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-bottom:12px;}
  .strategy-emoji{font-size:22px;margin-bottom:8px;}
  .strategy-title{font-weight:700;font-size:14px;color:#0f172a;margin-bottom:6px;}
  .strategy-body{font-size:13px;color:#374151;line-height:1.7;}
  .cta-wrap{background:#f0f6ff;border:1px solid #dbeafe;border-radius:14px;padding:36px;text-align:center;margin-top:8px;}
  .cta-title{color:#0f172a;font-size:20px;font-weight:800;margin-bottom:10px;}
  .cta-sub{color:#475569;font-size:13px;margin-bottom:24px;line-height:1.6;}
  .cta-btn{display:inline-block;background:#1e3a8a;color:#ffffff;font-weight:700;font-size:14px;padding:14px 32px;border-radius:100px;text-decoration:none;}
  .footer{background:#f8fafc;padding:28px 40px;text-align:center;border-top:1px solid #e2e8f0;}
  .footer p{font-size:11px;color:#94a3b8;line-height:1.8;}
  .footer a{color:#60a5fa;text-decoration:none;}
  ul.list{padding-left:22px;margin-top:8px;list-style-type:disc;}
  ul.list li{font-size:13px;color:#374151;margin-bottom:6px;line-height:1.6;list-style-type:disc;}
  .tag{display:inline-block;background:#f1f5f9;color:#475569;font-size:11px;font-weight:600;padding:4px 10px;border-radius:100px;margin-top:10px;}
  .divider{border:none;border-top:1px solid #f1f5f9;margin:32px 0;}
  @media only screen and (max-width:480px){
    .wrap{margin:0;border-radius:0;}
    .cover{padding:36px 24px 32px;}
    .cover-title{font-size:24px;}
    .body{padding:28px 20px;}
    .footer{padding:20px;}
    .cta-wrap{padding:28px 20px;}
  }
  /* ─── Force Light Mode (Apple Mail iOS dark mode override) ─── */
  @media (prefers-color-scheme:dark){
    html,body{background-color:#f0f4f8 !important;color:#1a1a1a !important;}
    .wrap{background-color:#ffffff !important;}
    .cover{background-color:#ffffff !important;}
    .body{background-color:#ffffff !important;color:#1a1a1a !important;}
    .greeting{color:#374151 !important;}
    .greeting strong{color:#1e3a8a !important;}
    .section-body{color:#374151 !important;}
    .section-body p{color:#374151 !important;}
    .box{background-color:#f0f6ff !important;}
    .box-title{color:#1e3a8a !important;}
    ul.list li{color:#374151 !important;}
    .tool-item{background-color:#f8fafc !important;border-color:#e2e8f0 !important;}
    .tool-name{color:#0f172a !important;}
    .tool-desc{color:#64748b !important;}
    .tool-tag{background-color:#dbeafe !important;color:#1e3a8a !important;}
    .strategy{background-color:#ffffff !important;border-color:#e2e8f0 !important;}
    .strategy-title{color:#0f172a !important;}
    .strategy-body{color:#374151 !important;}
    .cta-wrap{background-color:#f0f6ff !important;border-color:#dbeafe !important;}
    .cta-title{color:#0f172a !important;}
    .cta-sub{color:#475569 !important;}
    .cta-btn{background-color:#1e3a8a !important;color:#ffffff !important;}
    .footer{background-color:#f8fafc !important;border-top-color:#e2e8f0 !important;}
    .footer p{color:#94a3b8 !important;}
    .tag{background-color:#f1f5f9 !important;color:#475569 !important;}
    .divider{border-top-color:#f1f5f9 !important;}
    h1,h2,h3,h4,h5,h6{color:#0f172a !important;}
    .sec-num{background-color:#1e3a8a !important;color:#ffffff !important;}
    .sec-title{color:#0f172a !important;}
    .step-num{background-color:#1e3a8a !important;color:#ffffff !important;}
    .step-title{color:#0f172a !important;}
    .step-body{color:#374151 !important;}
  }
</style>
<!--[if mso]><style>body{background:#f0f4f8!important;}</style><![endif]-->
</head>
<body bgcolor="#f0f4f8" style="margin:0;padding:0;background-color:#f0f4f8;">
<div class="wrap" style="max-width:680px;margin:32px auto;background-color:#ffffff;border-radius:16px;overflow:hidden;">

  <!-- Cover -->
  <div class="cover">
    <div class="cover-badge">限時免費電子書 · 2026版</div>
    <div class="cover-title">《2026 AI 變現全景地圖》</div>
    <div class="cover-sub">從 0 到 1，打造高獲利一人 AI 事業</div>
    <div class="cover-divider"></div>
    <div class="cover-meta">老 J AI 實驗室 出品 · 12年+ 零售業高階主管親測</div>
  </div>

  <!-- Body -->
  <div class="body">

    <p class="greeting">
      嗨！感謝你訂閱 <strong>老 J AI 實驗室</strong>。<br/>
      這份《2026 AI 變現全景地圖》是我花了數個月整理，結合親身實戰驗證的完整指南。不談空泛理論，只給你<strong>立即可執行的行動方案</strong>。
    </p>

    <!-- Section 1 -->
    <div class="section">
      ${sectionTitle('1', '2026 AI 變現核心思維')}
      <div class="section-body">
        <p>2026 年，AI 工具已不再是「加分項」，而是<strong>一人公司生存的基本門檻</strong>。關鍵不在於你用了多少 AI，而在於你是否用 AI 建立了一套可複製的<strong>獲利系統</strong>。</p>
        <div class="box">
          <div class="box-title">🔑 三大核心原則</div>
          <ul class="list">
            <li><strong>精實驗證優先</strong> — 先用最小成本測試市場需求，再投入大量資源</li>
            <li><strong>PLG（產品主導增長）</strong> — 讓產品本身帶來用戶，降低獲客成本</li>
            <li><strong>自動化即護城河</strong> — 把你的最佳流程固化成工作流，讓 AI 24小時運轉</li>
          </ul>
        </div>
      </div>
    </div>

    <hr class="divider"/>

    <!-- Section 2 -->
    <div class="section">
      ${sectionTitle('2', 'AI 變現路徑圖：5 條主要跑道')}
      <div class="section-body">
        <p>根據技能背景與資源狀況，你可以選擇最適合自己的切入點：</p>
        <div style="margin-top:14px">
          <div class="strategy">
            <div class="strategy-emoji">✍️</div>
            <div class="strategy-title">跑道 A｜AI 內容變現</div>
            <div class="strategy-body">用 AI 規模化產出內容（YouTube、Podcast、部落格），透過廣告、贊助、課程銷售獲利。<strong>門檻最低</strong>，適合從 0 開始的人。</div>
          </div>
          <div class="strategy">
            <div class="strategy-emoji">🛠️</div>
            <div class="strategy-title">跑道 B｜AI 工具＆服務外包</div>
            <div class="strategy-body">為中小企業提供 AI 流程導入服務（自動化報告、客服機器人、數據分析），每月固定收費。<strong>高利潤、高黏著度</strong>。</div>
          </div>
          <div class="strategy">
            <div class="strategy-emoji">🎓</div>
            <div class="strategy-title">跑道 C｜AI 知識產品</div>
            <div class="strategy-body">打包你的 AI 使用心法成線上課程、電子書、Prompt 資料庫。<strong>一次製作，持續被動收入</strong>。</div>
          </div>
          <div class="strategy">
            <div class="strategy-emoji">🤖</div>
            <div class="strategy-title">跑道 D｜AI Agent ＆ 自動化</div>
            <div class="strategy-body">建立能自主完成任務的 AI Agent，提供給企業或個人訂閱使用。<strong>技術門檻較高</strong>，但競爭壁壘也最高。</div>
          </div>
          <div class="strategy">
            <div class="strategy-emoji">🏪</div>
            <div class="strategy-title">跑道 E｜AI 輔助電商＆選品</div>
            <div class="strategy-body">用 AI 做選品分析、商品文案、廣告優化，搭配電商平台（蝦皮、Shopee）快速起量。<strong>老 J 最熟悉的跑道</strong>。</div>
          </div>
        </div>
      </div>
    </div>

    <hr class="divider"/>

    <!-- Section 3 -->
    <div class="section">
      ${sectionTitle('3', '必備 AI 工具清單（2026 精選）')}
      <div class="section-body">
        <p>不需要用所有工具，根據你的跑道選擇最適合的組合：</p>
        <div style="margin-top:14px">
          <div class="tool-item"><div class="tool-name">ChatGPT / Claude</div><div class="tool-desc">核心大腦，文案、策略、分析</div><span class="tool-tag">所有跑道必備</span></div>
          <div class="tool-item"><div class="tool-name">Midjourney / Flux</div><div class="tool-desc">AI 圖像生成，品牌視覺</div><span class="tool-tag">內容 / 電商</span></div>
          <div class="tool-item"><div class="tool-name">Make / n8n</div><div class="tool-desc">無代碼自動化工作流平台</div><span class="tool-tag">自動化必備</span></div>
          <div class="tool-item"><div class="tool-name">Notion AI</div><div class="tool-desc">知識管理 + AI 寫作協作</div><span class="tool-tag">知識產品</span></div>
          <div class="tool-item"><div class="tool-name">ElevenLabs</div><div class="tool-desc">AI 聲音複製，Podcast / 影片配音</div><span class="tool-tag">內容創作</span></div>
          <div class="tool-item"><div class="tool-name">Perplexity AI</div><div class="tool-desc">即時網路 AI 搜尋，市場調研</div><span class="tool-tag">選品 / 策略</span></div>
          <div class="tool-item"><div class="tool-name">Dify / Flowise</div><div class="tool-desc">自建 AI Agent 與知識庫</div><span class="tool-tag">Agent 跑道</span></div>
          <div class="tool-item"><div class="tool-name">Canva AI</div><div class="tool-desc">快速設計，社群素材批量產出</div><span class="tool-tag">內容 / 電商</span></div>
        </div>
        <span class="tag">💡 老 J 建議：先精通 2-3 個，再橫向擴展</span>
      </div>
    </div>

    <hr class="divider"/>

    <!-- Section 4 -->
    <div class="section">
      ${sectionTitle('4', '3 個立即可執行的自動化工作流')}
      <div class="section-body">
        ${step('A', '社群內容自動化流水線', '工具：ChatGPT → Canva API → Buffer<br/>流程：每天自動生成 3 個社群貼文草稿 → AI 配圖 → 排程發布。<br/><strong>節省時間：每週省下 6-8 小時</strong>的內容製作時間。')}
        ${step('B', '電商選品情報自動推送', '工具：Make + Perplexity API + Gmail<br/>流程：每天抓取蝦皮熱銷榜 → AI 分析競品價格與評論 → 自動寄送選品報告到你的信箱。<br/><strong>節省時間：省下每天 1-2 小時的人工蒐集</strong>。')}
        ${step('C', '客戶詢問 AI 自動回覆系統', '工具：Dify + LINE Messaging API + 知識庫<br/>流程：把你的 FAQ、產品資訊餵給 AI → 客戶在 LINE 上詢問時自動秒回 → 超出範圍才轉人工。<br/><strong>效果：客服效率提升 80%，平均回覆時間 &lt;30 秒</strong>。')}
      </div>
    </div>

    <hr class="divider"/>

    <!-- Section 5 -->
    <div class="section">
      ${sectionTitle('5', '老 J 親測有效的選品策略')}
      <div class="section-body">
        <div class="box">
          <div class="box-title">📊 選品黃金三角評估法</div>
          <ul class="list">
            <li><strong>需求強度</strong> — 用 Perplexity / Google Trends 確認每月搜尋量 &gt; 10,000</li>
            <li><strong>競爭密度</strong> — 蝦皮同類商品 &lt; 500 件，或前 10 名評論數 &lt; 200</li>
            <li><strong>利潤空間</strong> — 毛利率至少 40%，扣除廣告費後淨利 &gt; 20%</li>
          </ul>
        </div>
        <p style="margin-top:12px;font-size:13px;color:#374151;line-height:1.7;">
          這三個條件同時滿足，勝率超過 70%。我在 12 年零售主管生涯中測試過數百個品項，這套方法讓我把新品失敗率從 60% 降到 25% 以下。
        </p>
        <div class="box box-green" style="margin-top:14px;background:#f0fdf4;border-left-color:#16a34a;">
          <div class="box-title" style="color:#16a34a;">✅ 2026 推薦熱門品類（AI 輔助選品）</div>
          <ul class="list">
            <li>AI 週邊配件（AI Pin、智慧音箱配件）</li>
            <li>健康科技產品（穿戴裝置、睡眠追蹤）</li>
            <li>一人辦公室設備（人體工學、居家工作周邊）</li>
            <li>寵物科技（自動餵食器、寵物監控）</li>
          </ul>
        </div>
      </div>
    </div>

    <hr class="divider"/>

    <!-- CTA -->
    <div class="cta-wrap">
      <div class="cta-title">準備好開始你的 AI 變現之路了嗎？</div>
      <div class="cta-sub">
        老 J AI 實驗室持續更新最新的 AI 工具評測、實戰案例與變現策略。<br/>
        歡迎到官網探索更多 AI 工具與資源。
      </div>
      <a href="${appUrl}" class="cta-btn">前往 老 J AI 實驗室 →</a>
    </div>

  </div>

  <!-- Footer -->
  <div class="footer">
    <p>
      你收到這封信，是因為你在 <a href="${appUrl}">老 J AI 實驗室</a> 訂閱了《AI 變現全景地圖》。<br/>
      發送至：${email}<br/><br/>
      © 2026 老 J AI 實驗室 · 保留所有權利
    </p>
  </div>

</div>
</body>
</html>`;
}

/* ── Inquiry Confirmation Email ────────────────────────────────────────────── */
function inquiryConfirmationHtml(name: string): string {
  const appUrl = process.env.APP_URL || 'https://www.oldjailab.com';
  return `<!DOCTYPE html>
<html lang="zh-TW"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>諮詢已收到</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;}
  body{background:#f4f4f0;font-family:'Helvetica Neue',Arial,'PingFang TC','Microsoft JhengHei',sans-serif;color:#1a1a1a;}
  .wrap{max-width:600px;margin:32px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 40px rgba(0,0,0,.08);}
  .header{background:linear-gradient(135deg,#0f172a,#1e3a8a);padding:40px;text-align:center;}
  .header h1{color:#fff;font-size:24px;font-weight:800;}
  .header p{color:#93c5fd;font-size:13px;margin-top:8px;}
  .body{padding:36px 40px;}
  .body p{font-size:14px;color:#374151;line-height:1.8;margin-bottom:16px;}
  .body strong{color:#0f172a;}
  .highlight{background:#f0f6ff;border-left:4px solid #1e3a8a;border-radius:0 10px 10px 0;padding:16px 20px;margin:20px 0;}
  .highlight p{margin:0;font-size:13px;}
  .cta{text-align:center;margin:28px 0 8px;}
  .cta a{display:inline-block;background:#0f172a;color:#fff;padding:14px 32px;border-radius:100px;font-weight:700;font-size:14px;text-decoration:none;}
  .footer{background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;}
  .footer p{font-size:11px;color:#94a3b8;line-height:1.8;}
  .footer a{color:#60a5fa;text-decoration:none;}
  @media(max-width:480px){.wrap{margin:0;border-radius:0;}.header,.body{padding:28px 20px;}.footer{padding:20px;}}
</style></head><body>
<div class="wrap">
  <div class="header">
    <h1>感謝您的諮詢！</h1>
    <p>老 J AI 實驗室 已收到您的合作需求</p>
  </div>
  <div class="body">
    <p>${name} 您好，</p>
    <p>感謝您對 <strong>老 J AI 實驗室</strong> 的信任！我們已收到您的合作諮詢，會在 <strong>1-2 個工作天內</strong> 回覆您。</p>
    <div class="highlight">
      <p><strong>接下來的流程：</strong></p>
      <p>1. 老 J 會親自閱讀您的需求<br/>2. 安排合適的時段與您溝通<br/>3. 提供量身定制的 AI 解決方案</p>
    </div>
    <p>在等待回覆的期間，歡迎先瀏覽我們的 AI 工具箱，探索更多實用工具。</p>
    <div class="cta">
      <a href="${appUrl}/tools">探索 AI 工具箱 →</a>
    </div>
  </div>
  <div class="footer">
    <p>此信件由 <a href="${appUrl}">老 J AI 實驗室</a> 自動發送<br/>© ${new Date().getFullYear()} 老 J AI 實驗室 · 保留所有權利</p>
  </div>
</div></body></html>`;
}

export async function sendInquiryConfirmation(to: string, name: string): Promise<void> {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS ||
      process.env.SMTP_USER === 'your@gmail.com') {
    console.warn('[mailer] SMTP 未設定，跳過寄送確認信。');
    return;
  }
  const fromName = process.env.SMTP_FROM_NAME || '老 J AI 實驗室';
  await transporter.sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to,
    subject: '✅ 我們已收到您的諮詢 — 老 J AI 實驗室',
    html: inquiryConfirmationHtml(name),
  });
  console.log(`[mailer] 諮詢確認信已寄送至 ${to}`);
}

/* ── Admin Notification Email ─────────────────────────────────────────────── */
interface InquiryInfo {
  name: string;
  email: string;
  company: string;
  service_type: string;
  budget: string;
  message: string;
}

export async function sendAdminNotification(inquiry: InquiryInfo): Promise<void> {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS ||
      process.env.SMTP_USER === 'your@gmail.com') {
    console.warn('[mailer] SMTP 未設定，跳過管理員通知。');
    return;
  }
  const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER;
  const fromName = process.env.SMTP_FROM_NAME || '老 J AI 實驗室';

  const html = `<!DOCTYPE html>
<html lang="zh-TW"><head><meta charset="UTF-8"/></head><body style="font-family:Arial,sans-serif;background:#f8fafc;padding:20px;">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
  <div style="background:#0f172a;color:#fff;padding:24px 32px;">
    <h2 style="margin:0;font-size:18px;">🔔 新合作諮詢通知</h2>
  </div>
  <div style="padding:28px 32px;">
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      <tr><td style="padding:10px 0;color:#6b7280;width:100px;vertical-align:top;">姓名</td><td style="padding:10px 0;font-weight:700;">${inquiry.name}</td></tr>
      <tr><td style="padding:10px 0;color:#6b7280;vertical-align:top;">Email</td><td style="padding:10px 0;"><a href="mailto:${inquiry.email}" style="color:#1e3a8a;">${inquiry.email}</a></td></tr>
      <tr><td style="padding:10px 0;color:#6b7280;vertical-align:top;">公司</td><td style="padding:10px 0;">${inquiry.company || '未填寫'}</td></tr>
      <tr><td style="padding:10px 0;color:#6b7280;vertical-align:top;">服務類型</td><td style="padding:10px 0;"><span style="background:#dbeafe;color:#1e3a8a;padding:2px 10px;border-radius:100px;font-size:12px;font-weight:600;">${inquiry.service_type}</span></td></tr>
      <tr><td style="padding:10px 0;color:#6b7280;vertical-align:top;">預算</td><td style="padding:10px 0;">${inquiry.budget || '未填寫'}</td></tr>
      <tr><td style="padding:10px 0;color:#6b7280;vertical-align:top;">訊息</td><td style="padding:10px 0;line-height:1.7;white-space:pre-wrap;">${inquiry.message}</td></tr>
    </table>
    <div style="margin-top:24px;text-align:center;">
      <a href="${process.env.APP_URL || 'https://www.oldjailab.com'}/admin" style="display:inline-block;background:#0f172a;color:#fff;padding:12px 28px;border-radius:100px;font-weight:700;font-size:13px;text-decoration:none;">前往後台管理 →</a>
    </div>
  </div>
</div></body></html>`;

  await transporter.sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to: adminEmail,
    subject: `[老J AI 實驗室] 新合作諮詢 — ${inquiry.name}`,
    html,
  });
  console.log(`[mailer] 管理員通知已寄送至 ${adminEmail}`);
}

/* ── New Post Notification Email ──────────────────────────────────────────── */
interface NewPostInfo {
  title: string;
  excerpt: string;
  coverImage: string;
  postUrl: string;
  category: string;
  author: string;
}

function newPostHtml(post: NewPostInfo): string {
  const appUrl = process.env.APP_URL || 'https://www.oldjailab.com';
  const coverSection = post.coverImage
    ? `<div style="border-radius:12px;overflow:hidden;margin-bottom:24px;"><img src="${appUrl}${post.coverImage}" alt="${post.title}" style="display:block;width:100%;height:auto;border-radius:12px;" /></div>`
    : '';
  return `<!DOCTYPE html>
<html lang="zh-TW"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="color-scheme" content="light"/><title>新文章通知</title>
<style>
  :root{color-scheme:light;}
  *{margin:0;padding:0;box-sizing:border-box;}
  body{background:#f0f4f8;font-family:'Helvetica Neue',Arial,'PingFang TC','Microsoft JhengHei',sans-serif;color:#1a1a1a;}
  .wrap{max-width:640px;margin:32px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 40px rgba(0,0,0,.08);}
  @media(max-width:480px){.wrap{margin:0;border-radius:0;}.cover{padding:32px 20px !important;}.body{padding:24px 20px !important;}.footer{padding:20px !important;}}
  /* ─── Force Light Mode (Apple Mail iOS dark mode override) ─── */
  @media(prefers-color-scheme:dark){
    html,body{background-color:#f0f4f8 !important;color:#1a1a1a !important;}
    .wrap{background-color:#ffffff !important;}
    .body{background-color:#ffffff !important;color:#374151 !important;}
    .body p{color:#374151 !important;}
    .excerpt{color:#64748b !important;}
    .cat-badge{background-color:#dbeafe !important;color:#1e3a8a !important;}
    .footer{background-color:#f8fafc !important;border-top-color:#e2e8f0 !important;}
    .footer p{color:#94a3b8 !important;}
    h2{color:#0f172a !important;}
  }
</style></head><body bgcolor="#f0f4f8" style="margin:0;padding:0;background-color:#f0f4f8;">
<div class="wrap" style="max-width:640px;margin:32px auto;background-color:#ffffff;border-radius:16px;overflow:hidden;">

  <!-- Brand Header -->
  <div class="cover" style="background:#ffffff;border-top:4px solid #1e3a8a;border-bottom:1px solid #e2e8f0;padding:40px;text-align:center;">
    <div style="display:inline-block;background:#dbeafe;color:#1e3a8a;font-size:11px;font-weight:700;letter-spacing:2px;padding:6px 16px;border-radius:100px;margin-bottom:16px;text-transform:uppercase;">新文章上線</div>
    <h1 style="color:#0f172a;font-size:26px;font-weight:800;line-height:1.3;margin-bottom:8px;">老 J AI 實驗室</h1>
    <p style="color:#475569;font-size:13px;">AI 自動化 · 工具實測 · 一人公司實戰</p>
  </div>

  <!-- Body -->
  <div class="body" style="padding:36px 40px;background:#ffffff;">
    <p style="font-size:15px;color:#374151;margin-bottom:24px;line-height:1.7;">
      嗨！老 J 剛發布了一篇新文章，快來看看吧 👇
    </p>

    ${coverSection}

    <span class="cat-badge" style="display:inline-block;background:#dbeafe;color:#1e3a8a;font-size:11px;font-weight:600;padding:4px 12px;border-radius:100px;margin-bottom:12px;">${post.category}</span>

    <h2 style="font-size:22px;font-weight:800;color:#0f172a;line-height:1.35;margin-bottom:12px;">${post.title}</h2>

    <p class="excerpt" style="font-size:14px;color:#64748b;line-height:1.8;margin-bottom:28px;">${post.excerpt || ''}</p>

    <div style="text-align:center;margin-bottom:8px;">
      <a href="${post.postUrl}" style="display:inline-block;background:linear-gradient(135deg,#0f172a,#1e3a8a);color:#ffffff;font-weight:700;font-size:15px;padding:16px 40px;border-radius:100px;text-decoration:none;">閱讀全文 →</a>
    </div>
  </div>

  <!-- Footer -->
  <div class="footer" style="background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;">
    <p style="font-size:11px;color:#94a3b8;line-height:1.8;">
      你收到這封信，是因為你訂閱了 <a href="${appUrl}" style="color:#60a5fa;text-decoration:none;">老 J AI 實驗室</a> 的文章通知。<br/>
      © ${new Date().getFullYear()} 老 J AI 實驗室 · 保留所有權利
    </p>
  </div>

</div></body></html>`;
}

export async function sendNewPostNotification(to: string, post: NewPostInfo): Promise<void> {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS ||
      process.env.SMTP_USER === 'your@gmail.com') {
    console.warn('[mailer] SMTP 未設定，跳過新文章通知。');
    return;
  }
  const fromName = process.env.SMTP_FROM_NAME || '老 J AI 實驗室';
  await transporter.sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to,
    subject: `📬 新文章：${post.title} — 老 J AI 實驗室`,
    html: newPostHtml(post),
  });
  console.log(`[mailer] 新文章通知已寄送至 ${to}`);
}

/* ── 彙整信／會員電子報（開場＋自訂內文＋文章卡片）──────────────────────────────── */
export interface DigestItem {
  title: string;
  excerpt: string;
  coverImage: string;
  category: string;
  postUrl: string;
}

/** 一封電子報的內容：開場文字、自訂內文（HTML）、文章卡片，三者都可以是空的 */
export interface NewsletterContent {
  intro: string;
  bodyHtml: string;
  items: DigestItem[];
  badge?: string;   // 信件頂端的小標籤
  title?: string;   // HTML <title>
}

const escHtml = (s: string) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * 把後台編輯器或 Notion 轉出來的 HTML 整理成信件能用的樣子：
 * 拿掉 script、iframe／影片改成「觀看影片」連結、相對網址改成絕對網址、常見標籤補行內樣式。
 */
export function emailBodyHtml(html: string, appUrl: string, look: 'brand' | 'letter' = 'brand'): string {
  let h = String(html || '');
  h = h.replace(/<script[\s\S]*?<\/script>/gi, '');
  h = h.replace(/<iframe[^>]*\ssrc="([^"]+)"[^>]*>\s*<\/iframe>/gi, (_m: string, src: string) => {
    const watch = src.replace(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+).*/, 'youtube.com/watch?v=$1');
    return `<p><a href="${watch}">▶ 觀看影片</a></p>`;
  });
  h = h.replace(/<video[^>]*\ssrc="([^"]+)"[^>]*>[\s\S]*?<\/video>/gi, (_m: string, src: string) => `<p><a href="${src}">▶ 觀看影片</a></p>`);
  h = h.replace(/(\s(?:src|href))="\/(?!\/)/g, `$1="${appUrl}/`);
  const styles: Record<string, string> = look === 'letter' ? LETTER_STYLES : {
    p: 'font-size:15px;color:#374151;line-height:1.8;margin:0 0 14px;',
    h1: 'font-size:22px;font-weight:800;color:#0f172a;line-height:1.4;margin:24px 0 10px;',
    h2: 'font-size:20px;font-weight:800;color:#0f172a;line-height:1.4;margin:22px 0 10px;',
    h3: 'font-size:17px;font-weight:700;color:#0f172a;line-height:1.45;margin:18px 0 8px;',
    ul: 'margin:0 0 14px;padding-left:22px;color:#374151;font-size:15px;line-height:1.8;',
    ol: 'margin:0 0 14px;padding-left:22px;color:#374151;font-size:15px;line-height:1.8;',
    li: 'margin:0 0 6px;',
    blockquote: 'margin:0 0 14px;padding:10px 16px;border-left:4px solid #1e3a8a;background:#f1f5f9;color:#334155;',
    img: 'display:block;max-width:100%;height:auto;border-radius:10px;margin:12px 0;',
    a: 'color:#1e3a8a;text-decoration:underline;',
    hr: 'border:0;border-top:1px solid #e2e8f0;margin:20px 0;',
    pre: 'background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow:auto;font-size:13px;line-height:1.6;',
    code: 'font-family:Consolas,Menlo,monospace;font-size:13px;',
    table: 'border-collapse:collapse;width:100%;margin:0 0 14px;font-size:14px;',
    th: 'border:1px solid #e2e8f0;padding:6px 8px;background:#f8fafc;text-align:left;',
    td: 'border:1px solid #e2e8f0;padding:6px 8px;vertical-align:top;',
  };
  for (const [tag, style] of Object.entries(styles)) {
    h = h.replace(new RegExp(`<${tag}(\\s[^>]*)?>`, 'gi'), (m: string, attrs: string = '') => {
      if (/\sstyle=/i.test(attrs)) return m;
      const selfClose = /\/\s*$/.test(attrs);
      const a = attrs.replace(/\s*\/\s*$/, '');
      return `<${tag}${a} style="${style}"${selfClose ? ' /' : ''}>`;
    });
  }
  return h;
}

// ── 純信件版型：沒有文章卡片的會員信件用，外觀和老J 用 Portaly 寄的電子報一致 ──
// 灰底、白色圓角信紙、黑字 15px、行高 27px；沒有品牌抬頭；頁尾只有取消訂閱。
const LETTER_FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang TC','Microsoft JhengHei',Helvetica,Arial,sans-serif";
const LETTER_TEXT = `font-family:${LETTER_FONT};font-size:15px;line-height:27px;color:#000000;`;
/** 內文標籤沒有自己寫樣式時補上的樣式。段落下方留一行的距離，等於 Portaly 信裡的空行。 */
const LETTER_STYLES: Record<string, string> = {
  p: `${LETTER_TEXT}margin:0 0 27px;`,
  h1: `font-family:${LETTER_FONT};font-size:22px;line-height:30px;color:#000000;margin:0 0 8px;font-weight:bold;`,
  h2: `font-family:${LETTER_FONT};font-size:20px;line-height:28px;color:#000000;margin:0 0 8px;font-weight:bold;`,
  h3: `font-family:${LETTER_FONT};font-size:17px;line-height:24px;color:#000000;margin:0 0 6px;font-weight:bold;`,
  ul: 'margin:0 0 27px 24px;padding:0;',
  ol: 'margin:0 0 27px 24px;padding:0;',
  li: `${LETTER_TEXT}margin:0;`,
  blockquote: `${LETTER_TEXT}margin:0 0 27px;padding:10px 16px;border-left:4px solid #0F8481;background:#F4F5F7;`,
  img: 'display:block;width:100%;max-width:552px;height:auto;border:0;border-radius:6px;margin:0 0 8px;',
  a: 'color:#0F8481;text-decoration:underline;',
  hr: 'border:0;border-top:1px solid #E2E8F0;margin:0 0 24px;',
  pre: 'background:#0f172a;color:#e2e8f0;padding:12px 14px;border-radius:8px;overflow:auto;font-size:13px;line-height:1.6;margin:0 0 27px;',
  code: 'font-family:Consolas,Menlo,monospace;font-size:13px;',
  table: 'border-collapse:collapse;width:100%;margin:0 0 27px;font-size:14px;',
  th: 'border:1px solid #E2E8F0;padding:6px 8px;background:#F4F5F7;text-align:left;',
  td: 'border:1px solid #E2E8F0;padding:6px 8px;vertical-align:top;',
};

function letterHtml(c: NewsletterContent, email: string, appUrl: string): string {
  const bodyHtml = String(c.bodyHtml || '').trim() ? emailBodyHtml(c.bodyHtml, appUrl, 'letter') : '';
  const introHtml = String(c.intro || '')
    .split(/\n+/).map(s => s.trim()).filter(Boolean)
    .map(s => `<p style="${LETTER_STYLES.p}">${escHtml(s)}</p>`)
    .join('\n');
  const parts = [introHtml, bodyHtml ? `<div class="nl-body">${bodyHtml}</div>` : ''].filter(Boolean).join('\n');
  const small = `font-family:${LETTER_FONT};font-size:12px;line-height:19px;color:#718096;margin:0;text-align:center`;
  const link = 'color:#718096;text-decoration:underline';
  return `<!DOCTYPE html>
<html lang="zh-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${escHtml(c.title ?? '老 J AI 實驗室')}</title></head>
<body style="margin:0;padding:0;background-color:#F4F5F7">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#F4F5F7" style="background-color:#F4F5F7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#ffffff" style="max-width:600px;background-color:#ffffff;border-radius:8px">
<tr><td style="padding:32px 24px;font-family:${LETTER_FONT};color:#000000;text-align:left">
${parts}
</td></tr>
<tr><td style="padding:0 24px 32px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td style="padding-top:16px;border-top:1px solid #E2E8F0"><p style="${small}">你會收到這封信，是因為你訂閱過<a href="${appUrl}" style="${link}">老 J AI 實驗室</a>。<br>不想再收到這類信件？<a href="${escHtml(unsubUrl(email))}" style="${link}">點此退訂</a></p></td></tr></table></td></tr>
</table>
</td></tr></table>
</body></html>`;
}

/** 多篇文章彙整信（沿用 newsletterHtml，輸出和 12/1 寄出的版本相同） */
export function digestHtml(items: DigestItem[], intro: string, email: string): string {
  return newsletterHtml({ intro, bodyHtml: '', items }, email);
}

export function newsletterHtml(c: NewsletterContent, email: string): string {
  const appUrl = (process.env.APP_URL || 'https://www.oldjailab.com').replace(/\/$/, '');
  const items = c.items || [];
  // 沒有文章卡片的信（自己寫的會員信件、Notion 匯入的信）用純信件版型；有文章卡片的彙整信維持原本的品牌版型
  if (items.length === 0) return letterHtml(c, email, appUrl);
  const imgSrc = (src: string) => (/^https?:\/\//.test(src) ? src : `${appUrl}${src.startsWith('/') ? '' : '/'}${src}`);
  const bodyHtml = String(c.bodyHtml || '').trim() ? emailBodyHtml(c.bodyHtml, appUrl) : '';
  const introRaw = String(c.intro || '');
  const introText = introRaw.trim() ? introRaw : (!bodyHtml && items.length ? `嗨！老 J 這次一口氣更新了 ${items.length} 篇文章 👇` : '');
  const introHtml = introText
    .split(/\n+/).map(s => s.trim()).filter(Boolean)
    .map(s => `<p style="font-size:15px;color:#374151;margin-bottom:12px;line-height:1.8;">${escHtml(s)}</p>`)
    .join('\n    ');
  const badge = c.badge ?? (items.length && !bodyHtml ? `新文章 ${items.length} 篇` : '會員電子報');
  const title = c.title ?? '新文章彙整';
  const cards = items.map((p, i) => `
    <div class="card" style="border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;margin-bottom:20px;background-color:#ffffff;">
      ${p.coverImage ? `<a href="${escHtml(p.postUrl)}" style="text-decoration:none;"><img src="${escHtml(imgSrc(p.coverImage))}" alt="${escHtml(p.title)}" width="560" style="display:block;width:100%;height:auto;border:0;" /></a>` : ''}
      <div style="padding:18px 20px 22px;">
        ${p.category ? `<span class="cat-badge" style="display:inline-block;background:#dbeafe;color:#1e3a8a;font-size:11px;font-weight:600;padding:4px 12px;border-radius:100px;margin-bottom:10px;">${escHtml(p.category)}</span>` : ''}
        <h2 style="font-size:18px;font-weight:800;color:#0f172a;line-height:1.45;margin-bottom:8px;"><a href="${escHtml(p.postUrl)}" style="color:#0f172a;text-decoration:none;">${i + 1}. ${escHtml(p.title)}</a></h2>
        <p class="excerpt" style="font-size:14px;color:#64748b;line-height:1.8;margin-bottom:16px;">${escHtml(p.excerpt)}</p>
        <a href="${escHtml(p.postUrl)}" style="display:inline-block;background:linear-gradient(135deg,#0f172a,#1e3a8a);background-color:#1e3a8a;color:#ffffff;font-weight:700;font-size:13px;padding:11px 26px;border-radius:100px;text-decoration:none;">閱讀全文 →</a>
      </div>
    </div>`).join('');
  const bodyParts: string[] = [];
  if (introHtml) bodyParts.push(introHtml);
  if (bodyHtml) bodyParts.push(`<div class="nl-body">${bodyHtml}</div>`);
  if (cards) bodyParts.push('<div style="height:12px;line-height:12px;">&nbsp;</div>', cards);
  return `<!DOCTYPE html>
<html lang="zh-TW"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="color-scheme" content="light"/><title>${escHtml(title)}</title>
<style>
  :root{color-scheme:light;}
  *{margin:0;padding:0;box-sizing:border-box;}
  body{background:#f0f4f8;font-family:'Helvetica Neue',Arial,'PingFang TC','Microsoft JhengHei',sans-serif;color:#1a1a1a;}
  .wrap{max-width:640px;margin:32px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 40px rgba(0,0,0,.08);}
  @media(max-width:480px){.wrap{margin:0;border-radius:0;}.cover{padding:32px 20px !important;}.body{padding:24px 16px !important;}.footer{padding:20px !important;}}
  @media(prefers-color-scheme:dark){
    html,body{background-color:#f0f4f8 !important;color:#1a1a1a !important;}
    .wrap,.card{background-color:#ffffff !important;}
    .body{background-color:#ffffff !important;color:#374151 !important;}
    .body p{color:#374151 !important;}
    .excerpt{color:#64748b !important;}
    .cat-badge{background-color:#dbeafe !important;color:#1e3a8a !important;}
    .footer{background-color:#f8fafc !important;border-top-color:#e2e8f0 !important;}
    .footer p{color:#94a3b8 !important;}
    h2,h2 a{color:#0f172a !important;}
  }
</style></head><body bgcolor="#f0f4f8" style="margin:0;padding:0;background-color:#f0f4f8;">
<div class="wrap" style="max-width:640px;margin:32px auto;background-color:#ffffff;border-radius:16px;overflow:hidden;">

  <!-- Brand Header -->
  <div class="cover" style="background:#ffffff;border-top:4px solid #1e3a8a;border-bottom:1px solid #e2e8f0;padding:40px;text-align:center;">
    <div style="display:inline-block;background:#dbeafe;color:#1e3a8a;font-size:11px;font-weight:700;letter-spacing:2px;padding:6px 16px;border-radius:100px;margin-bottom:16px;">${escHtml(badge)}</div>
    <h1 style="color:#0f172a;font-size:26px;font-weight:800;line-height:1.3;margin-bottom:8px;">老 J AI 實驗室</h1>
    <p style="color:#475569;font-size:13px;">AI 自動化 · 工具實測 · 一人公司實戰</p>
  </div>

  <!-- Body -->
  <div class="body" style="padding:32px 36px;background:#ffffff;">
    ${bodyParts.join('\n    ')}
  </div>

  <!-- Footer -->
  <div class="footer" style="background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;">
    <p style="font-size:11px;color:#94a3b8;line-height:1.8;">
      你收到這封信，是因為你訂閱了 <a href="${appUrl}" style="color:#60a5fa;text-decoration:none;">老 J AI 實驗室</a> 的文章通知。<br/>
      不想再收到？<a href="${escHtml(unsubUrl(email))}" style="color:#60a5fa;">取消訂閱</a><br/>
      © ${new Date().getFullYear()} 老 J AI 實驗室 · 保留所有權利
    </p>
  </div>

</div></body></html>`;
}

/** 伺服器能不能真的寄信：MAIL_DRY_RUN=1（本機測試只記 log）或 SMTP 帳密有設定 */
export function canSendMail(): boolean {
  if (process.env.MAIL_DRY_RUN === '1') return true;
  return !!(process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_USER !== 'your@gmail.com');
}

/** 寄一封電子報給一位收件人（每位收件人有自己的取消訂閱連結）。label 只影響 log 文字。 */
export async function sendNewsletterEmail(to: string, subject: string, c: NewsletterContent, label = '會員信件'): Promise<void> {
  if (process.env.MAIL_DRY_RUN === '1') {
    newsletterHtml(c, to);
    console.log(`[mailer] (MAIL_DRY_RUN) ${label}「${subject}」→ ${to}`);
    return;
  }
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS ||
      process.env.SMTP_USER === 'your@gmail.com') {
    console.warn(`[mailer] SMTP 未設定，跳過${label}。`);
    return;
  }
  const fromName = process.env.SMTP_FROM_NAME || '老 J AI 實驗室';
  await transporter.sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html: newsletterHtml(c, to),
    headers: { 'List-Unsubscribe': `<${unsubUrl(to)}>` },
  });
  console.log(`[mailer] ${label}已寄送至 ${to}`);
}

export async function sendDigestEmail(to: string, subject: string, items: DigestItem[], intro: string): Promise<void> {
  return sendNewsletterEmail(to, subject, { intro, bodyHtml: '', items }, '彙整信');
}

/* ── Ebook Email ──────────────────────────────────────────────────────────── */
export async function sendEbookEmail(to: string, name?: string): Promise<void> {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS ||
      process.env.SMTP_USER === 'your@gmail.com') {
    console.warn('[mailer] SMTP 未設定，跳過寄信。請在 .env 填入 SMTP_USER 與 SMTP_PASS。');
    return;
  }

  const fromName = process.env.SMTP_FROM_NAME || '老 J AI 實驗室';

  await transporter.sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to,
    subject: '🎁 《2026 不露臉 AI 音樂頻道變現指南》已送達 — 老 J AI 實驗室',
    html: ebookHtml(to, name),
  });

  console.log(`[mailer] 電子書已寄送至 ${to}`);
}

/** 寄出通話預約確認信（含 .ics 日曆邀請）給預約者，並通知老J */
export async function sendBookingEmails(opts: {
  name: string;
  email: string;
  slotLabel: string;
  topic: string;
  icsContent: string;
}): Promise<void> {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS || process.env.SMTP_USER === 'your@gmail.com') {
    console.warn('[mailer] SMTP 未設定，略過預約信');
    return;
  }
  const { name, email, slotLabel, topic, icsContent } = opts;
  const fromName = process.env.SMTP_FROM_NAME || '老 J AI 實驗室';
  const from = `"${fromName}" <${process.env.SMTP_USER}>`;
  const admin = process.env.ADMIN_EMAIL || process.env.SMTP_USER!;
  const ical = { method: 'REQUEST', content: icsContent, filename: 'invite.ics' };

  const greet = (name && name.trim()) ? name.trim() : '';
  const leadHtml = `<!DOCTYPE html><html lang="zh-TW"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="color-scheme" content="light"/><meta name="supported-color-schemes" content="light"/><style>:root{color-scheme:only light;}</style></head>
<body style="margin:0;background:#f0f4f8;font-family:'Helvetica Neue',Arial,'PingFang TC','Microsoft JhengHei',sans-serif;color:#1a1a1a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:32px 0;"><tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 40px rgba(0,0,0,.08);">
      <tr><td style="background:linear-gradient(135deg,#160F33,#6D28D9);padding:34px 40px;text-align:center;">
        <div style="color:#F0ABFC;font-size:12px;font-weight:700;letter-spacing:2px;">老 J AI 實驗室 · 諮詢通話</div>
        <h1 style="color:#fff;font-size:23px;margin:10px 0 0;line-height:1.4;">預約成功 ✅</h1>
      </td></tr>
      <tr><td style="padding:32px 40px;">
        <p style="font-size:15px;line-height:1.9;color:#374151;margin:0 0 18px;">嗨${greet}，你的諮詢通話已預約成功，期待跟你聊聊！</p>
        <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7FF;border:1px solid #EDE6FB;border-radius:12px;margin-bottom:18px;"><tr><td style="padding:20px 22px;">
          <div style="font-size:13px;color:#6D28D9;font-weight:700;margin-bottom:6px;">📅 時段（台灣時間）</div>
          <div style="font-size:18px;font-weight:800;color:#0f172a;margin-bottom:14px;">${slotLabel}</div>
          ${topic ? `<div style="font-size:13px;color:#6D28D9;font-weight:700;margin-bottom:6px;">💬 你想聊的</div><div style="font-size:14px;color:#374151;line-height:1.7;">${topic}</div>` : ''}
        </td></tr></table>
        <p style="font-size:14px;line-height:1.9;color:#374151;margin:0 0 6px;">我已附上日曆邀請，點一下就能加入你的 Google 日曆。<b>通話前我會把會議連結傳到這個信箱</b>，到時點連結加入即可。</p>
        <p style="font-size:13px;color:#6b7280;line-height:1.8;margin:16px 0 0;">如需改期或取消，直接回信告訴我就行。</p>
      </td></tr>
      <tr><td style="background:#0f0a1f;padding:22px 40px;text-align:center;">
        <div style="color:#9ca3af;font-size:12px;">老 J AI 實驗室 · <a href="https://www.oldjailab.com" style="color:#C4B5FD;text-decoration:none;">oldjailab.com</a></div>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;

  await transporter.sendMail({
    from, to: email,
    subject: `預約成功｜${slotLabel} 與老J 諮詢通話`,
    html: leadHtml,
    icalEvent: ical,
  });

  await transporter.sendMail({
    from, to: admin,
    subject: `📞 新預約：${name}（${slotLabel}）`,
    html: `<div style="font-family:Arial,'Microsoft JhengHei',sans-serif;font-size:14px;color:#1a1a1a">
      <p>有人在官網預約了諮詢通話：</p>
      <ul style="line-height:1.9">
        <li><b>時段：</b>${slotLabel}（台灣時間）</li>
        <li><b>稱呼：</b>${name}</li>
        <li><b>Email：</b>${email}</li>
        <li><b>主題：</b>${topic || '(未填)'}</li>
      </ul>
      <p style="color:#6b7280">已附日曆邀請；記得通話前把會議連結寄給對方。</p></div>`,
    icalEvent: ical,
  });

  console.log(`[mailer] 預約確認信已寄送：${email} / ${slotLabel}`);
}
