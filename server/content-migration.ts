import type Database from 'better-sqlite3';

/**
 * 首頁內容更新（伺服器啟動時執行，可重複執行）
 *
 * 後台存過的首頁文字會蓋過程式的預設值，所以 2026-12-23 完整課程停售後，
 * 資料庫裡仍提到「完整課程」的句子要另外換掉。
 * 只有文字和舊內容「完全相同」才會換：換過之後就不再命中，老J 之後在後台改的內容也不會被蓋掉。
 */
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
};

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
  const read = db.prepare("SELECT content FROM site_content WHERE page = 'home' AND section = ?");
  const write = db.prepare("UPDATE site_content SET content = ?, updated_at = datetime('now', '+8 hours') WHERE page = 'home' AND section = ?");
  for (const [section, map] of Object.entries(HOME_TEXT_UPDATES)) {
    const row = read.get(section) as { content: string } | undefined;
    if (!row) continue; // 後台沒存過，直接用程式預設值
    let parsed: any;
    try { parsed = JSON.parse(row.content); } catch { console.warn(`[content-migration] 略過 ${section}：內容不是有效的 JSON`); continue; }
    const { value, count } = replaceStrings(parsed, map);
    if (count === 0) continue;
    write.run(JSON.stringify(value), section);
    console.log(`[content-migration] ${section} 更新 ${count} 處文字`);
  }
}
