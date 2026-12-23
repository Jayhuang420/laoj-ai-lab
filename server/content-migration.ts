import type Database from 'better-sqlite3';
import { DEFAULTS as HOME } from '../src/content/homeDefaults.js';
import { WORKS_DEFAULTS as WORKS } from '../src/content/worksDefaults.js';

/**
 * 後台內容更新（伺服器啟動時執行，可重複執行）
 *
 * 後台存過的文字會蓋過程式的預設值，所以改版時資料庫裡的舊內容要另外換掉。
 * 只有內容還是當時那一版才會換：換過之後就不再命中，老J 之後在後台改的內容也不會被蓋掉。
 */

/* ── 整句替換：2026-12-23 完整課程停售、免費指南改到 Portaly 領取、學員數字更新 ── */
const HOME_TEXT_UPDATES: Record<string, Record<string, string>> = {
  guarantee: {
    '不用一開始就掏錢冒險.先領網站的免費指南，覺得這套打法對你有用，再考慮完整課程。買完課程遇到問題也不用擔心變孤兒':
      '不用一開始就掏錢冒險。先領免費指南，覺得這套打法對你有用，再考慮自學版電子書',
    '卡關有人答(完整課程享有)': '免費社群可以問',
    '專屬付費社群陪你做，操作卡住隨時發問': '加入 LINE 免費社群，有新教學第一時間通知，卡關也可以問',
    '持續更新(完整課程享有)': '照自己的步調',
    '未來新的被動收入教學，免費拿': '自學版是電子書，隨時翻開，照著截圖一步一步做',
  },
  revenueProof: {
    '以下皆為真實後台截圖，非模擬數據。多元收入管道持續累積中(此為完整課程後續會免費更新的包括聯盟行銷.蝦皮分潤等打造多元收入的方法)':
      '以下皆為真實後台截圖，非模擬數據。多元收入管道持續累積中',
  },
  faq: {
    '只要用合規工具生成原創音樂、不挪用他人素材，就能正常開通 YouTube 營利。課程會完整教你版權合規、原創聲明與避免被誤判的做法':
      '只要用合規工具生成原創音樂、不挪用他人素材，就能正常開通 YouTube 營利。免費指南和自學版電子書都有寫 YouTube 的 AI 標示與營利規定',
  },
  // 首頁的 Email 表單改成直接到 Portaly 領取，指南縮成 20 頁
  leadMagnet: {
    '拆解音樂頻道的選題、製作、上架、營利流程。輸入名稱/Email，立即免費寄到你的信箱': HOME.leadMagnet.subtitle,
    '從 0 到開通 YouTube 營利的行動清單': '從 0 到開通 YouTube 營利的 30 天行動清單',
  },
  // 學員頻道的公開數字（2026-12-23 查）
  students: {
    '2,200+ 訂閱 · 143 部影片': '2,600+ 訂閱 · 177 部影片',
    '590+ 訂閱 · 29 部影片': '680+ 訂閱 · 73 部影片',
    '560+ 訂閱 · 32 部影片': '1,800+ 訂閱 · 65 部影片',
    '880+ 訂閱 · 15 部影片': '2,000+ 訂閱 · 71 部影片',
    '580+ 訂閱 · 25 部影片': '1,000+ 訂閱 · 45 部影片',
    '870+ 訂閱 · 23 部影片': '990+ 訂閱 · 45 部影片',
    '把蘇軾、李商隱、李清照唱成歌，從 0 起步穩定週更，持續衝刺營利門檻中。': '把蘇軾、李商隱、李清照唱成歌，從 0 起步穩定週更，《木蘭辭》單支破 58 萬觀看。',
    '長片合輯策略正在起量，單支影片最高破 34k 觀看。': '長片合輯策略正在起量，單支影片最高 9.6 萬觀看。',
    '孟婆、白蛇、聶小倩……用原創曲說東方傳說，單支作品最高破 45k 觀看。': '孟婆、白蛇、聶小倩……用原創曲說東方傳說，單支作品最高破 22 萬觀看。',
    '節氣鉤子選題奏效，單支影片最高 2.68 萬觀看，從 0 養到近千訂閱。': '節氣鉤子選題奏效，單支影片最高 2.9 萬觀看，從 0 養到近千訂閱。',
  },
};

/* ── 整塊更新：when 認得出是舊內容才換 ── */
const HOT_VIDEO_VIEWS: Record<string, string> = {
  'zI_IaCD-j34': '93萬', P3rn0scCon0: '50萬', '9ccXL3ufTvI': '32萬', z6RX6rfhJ_I: '24萬', O_Nki1ARJAw: '18萬',
};
const videoId = (raw: any) => (String(raw ?? '').match(/[A-Za-z0-9_-]{11}/) || [''])[0];

const SECTION_UPDATES: { page: string; section: string; when: (c: any) => boolean; next: (c: any) => any }[] = [
  // 2026-12-23：收益實證拿掉蝦皮分潤和周邊販售，只留兩個 YouTube 頻道的最新數據
  {
    page: 'home', section: 'revenueProof',
    when: c => c.items.some((it: any) => it.img === '/images/proof/revenue_shopee.jpg'),
    next: c => ({ ...c, sectionSubtitle: HOME.revenueProof.sectionSubtitle, items: HOME.revenueProof.items, note: HOME.revenueProof.note }),
  },
  // 同一頁其他地方的頻道數據一起更新，免得互相對不上
  {
    page: 'home', section: 'stats',
    when: c => c.items.some((it: any) => it.number === 5 && it.label === '頻道月被動分潤'),
    next: c => ({
      ...c,
      items: c.items.map((it: any) => {
        if (it.number === 5 && it.label === '頻道月被動分潤') return HOME.stats.items[1];
        if (it.number === 51 && it.label === '運動合輯最高觀看') return { ...it, number: 93 };
        return it;
      }),
    }),
  },
  {
    page: 'home', section: 'channels',
    when: c => c.items.some((it: any) => it.metric === 'NT$2萬+'),
    next: c => ({
      ...c,
      items: c.items.map((it: any) => (it.metric === 'NT$2萬+'
        ? {
          ...it, metric: 'NT$1.3萬+', metricLabel: '月被動分潤（7–11 月平均）',
          desc: it.desc.replace('撥放量51萬,單隻影片賺了將近$60,000台幣', '播放量 93 萬，單支影片賺了約 14 萬台幣'),
        }
        : { ...it, desc: it.desc.replace('單曲《辭雪樓》破 4 萬觀看', '單曲《一念山河》破 50 萬觀看') })),
    }),
  },
  {
    page: 'home', section: 'vxyaWorks',
    when: c => c.hotVideos.some((v: any) => videoId(v.id) === 'P3rn0scCon0' && v.views.trim() === '16萬'),
    next: c => ({
      ...c,
      hotVideos: c.hotVideos
        .map((v: any) => ({ ...v, views: HOT_VIDEO_VIEWS[videoId(v.id)] || v.views }))
        .sort((a: any, b: any) => parseFloat(b.views) - parseFloat(a.views)),
    }),
  },
  // 2026-12-24：熱門影片改成所有破 20 萬觀看的作品、熱門 MV 改成最新的 10 支（舊清單最新只到 7 月）
  {
    page: 'home', section: 'vxyaWorks',
    when: c => c.hotVideos.map((v: any) => videoId(v.id)).join() === 'zI_IaCD-j34,P3rn0scCon0,9ccXL3ufTvI,z6RX6rfhJ_I,O_Nki1ARJAw',
    next: c => ({ ...c, videosTag: HOME.vxyaWorks.videosTag, hotVideos: HOME.vxyaWorks.hotVideos, hotMVs: HOME.vxyaWorks.hotMVs }),
  },
  // 2026-12-23：作品展示頁改成唯夏官網和 MV（原本 4 支都還在新清單裡）
  {
    page: 'works', section: 'mvs',
    when: c => c.items.map((it: any) => videoId(it.id)).join() === 'elewMWJiES4,qmCFGeCtIz8,P3rn0scCon0,FTGlZSquW_8',
    next: () => WORKS.mvs,
  },
];

/* ── 部落格內文：舊銷售站網址已失效（404），按鈕還在介紹停售的完整課程（2026-12-23） ── */
const BLOG_CONTENT_UPDATES: { slug: string; from: string; to: string }[] = [
  {
    slug: 'suno-ai-faceless-youtube-channel',
    from: 'href="https://ebook-sales-3680.zeabur.app/">點這裡了解完整課程內容 →</a>',
    to: 'href="https://ebook.oldjailab.com/?utm_source=oldjailab&amp;utm_medium=blog_post#self">點這裡看自學版電子書 →</a>',
  },
  {
    slug: 'ai-copywriting-8-bookings-in-6-hours',
    from: 'href="https://ebook-sales-3680.zeabur.app/">👉 點這裡了解「用 AI 打造你的音樂頻道第一條被動收入」課程 →</a>',
    to: 'href="https://ebook.oldjailab.com/?utm_source=oldjailab&amp;utm_medium=blog_post">👉 點這裡看 AI 歌手經紀人品牌課（即將推出）和自學版電子書 →</a>',
  },
];

/** 走訪整份內容，遇到完全相同的舊句子就換成新句子；回傳換了幾處。 */
function replaceStrings(node: any, map: Record<string, string>): { value: any; count: number } {
  if (typeof node === 'string') {
    const next = Object.prototype.hasOwnProperty.call(map, node) ? map[node] : undefined;
    return next === undefined ? { value: node, count: 0 } : { value: next, count: 1 };
  }
  if (Array.isArray(node)) {
    let count = 0;
    const value = node.map(v => { const r = replaceStrings(v, map); count += r.count; return r.value; });
    return { value, count };
  }
  if (node && typeof node === 'object') {
    let count = 0;
    const value: Record<string, any> = {};
    for (const [k, v] of Object.entries(node)) { const r = replaceStrings(v, map); count += r.count; value[k] = r.value; }
    return { value, count };
  }
  return { value: node, count: 0 };
}

export function runContentMigration(db: Database.Database): void {
  const readStmt = db.prepare('SELECT content FROM site_content WHERE page = ? AND section = ?');
  const writeStmt = db.prepare("UPDATE site_content SET content = ?, updated_at = datetime('now', '+8 hours') WHERE page = ? AND section = ?");

  /** 後台沒存過（直接用程式預設值）或內容壞掉時回傳 undefined */
  const read = (page: string, section: string): any => {
    const row = readStmt.get(page, section) as { content: string } | undefined;
    if (!row) return undefined;
    try { return JSON.parse(row.content); } catch { console.warn(`[content-migration] 略過 ${page}/${section}：內容不是有效的 JSON`); return undefined; }
  };

  for (const [section, map] of Object.entries(HOME_TEXT_UPDATES)) {
    const parsed = read('home', section);
    if (parsed === undefined) continue;
    const { value, count } = replaceStrings(parsed, map);
    if (count === 0) continue;
    writeStmt.run(JSON.stringify(value), 'home', section);
    console.log(`[content-migration] home/${section} 更新 ${count} 處文字`);
  }

  for (const u of SECTION_UPDATES) {
    const parsed = read(u.page, u.section);
    if (parsed === undefined) continue;
    // 後台改過格式時判斷式可能讀不到欄位：略過就好，不能讓伺服器起不來
    try {
      if (!u.when(parsed)) continue;
      writeStmt.run(JSON.stringify(u.next(parsed)), u.page, u.section);
      console.log(`[content-migration] ${u.page}/${u.section} 已換成新版內容`);
    } catch (e: any) {
      console.warn(`[content-migration] 略過 ${u.page}/${u.section}：${e?.message}`);
    }
  }

  const readPost = db.prepare('SELECT content FROM blog_posts WHERE slug = ?');
  const writePost = db.prepare("UPDATE blog_posts SET content = ?, updated_at = datetime('now', '+8 hours') WHERE slug = ?");
  for (const u of BLOG_CONTENT_UPDATES) {
    const row = readPost.get(u.slug) as { content: string | null } | undefined;
    if (!row?.content?.includes(u.from)) continue;
    writePost.run(row.content.replace(u.from, () => u.to), u.slug);
    console.log(`[content-migration] 文章 ${u.slug} 的舊課程連結已換掉`);
  }
}
