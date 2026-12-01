import { Client } from '@notionhq/client';

const NOTION_TOKEN = process.env.NOTION_TOKEN;
const NOTION_DB_ID = process.env.NOTION_DB_ID;
// 「課程銷售名單」大類下的「免費領取名單」DB（與諮詢 DB 同一個 Notion 整合）
const NOTION_SUBSCRIBERS_DB_ID = process.env.NOTION_SUBSCRIBERS_DB_ID || '3725ba27-e0b3-813c-a494-faee5d83b86f';
// 「📞 通話預約」DB（官網預約頁寫入）
const NOTION_BOOKING_DB_ID = process.env.NOTION_BOOKING_DB || '37f5ba27-e0b3-81c6-9e03-f71fb16327de';

let notion: Client | null = null;

if (NOTION_TOKEN && NOTION_DB_ID) {
  notion = new Client({ auth: NOTION_TOKEN });
  console.log('[notion] Notion 整合已啟用。');
} else {
  console.warn('[notion] NOTION_TOKEN 或 NOTION_DB_ID 未設定，Notion 整合已停用。');
}

/** 給後台「Notion 連動」用：取得目前的 Notion 連線（沒設定就是 null） */
export function getNotionClient(): Client | null {
  return notion;
}

/** 官網會寫入的三個 Notion 資料庫 */
export const NOTION_DATABASES: { key: string; label: string; id: string }[] = [
  { key: 'inquiries', label: '合作諮詢', id: NOTION_DB_ID || '' },
  { key: 'subscribers', label: '免費領取名單（訂閱者）', id: NOTION_SUBSCRIBERS_DB_ID },
  { key: 'booking', label: '通話預約', id: NOTION_BOOKING_DB_ID },
];

// Notion API 2025-09-03 起，資料庫底下多一層「資料來源」，查詢要用 data source id（@notionhq/client v5 已移除 databases.query）
const dataSourceCache = new Map<string, string>();
export async function dataSourceIdOf(databaseId: string): Promise<string> {
  if (!notion) throw new Error('Notion 未設定');
  const cached = dataSourceCache.get(databaseId);
  if (cached) return cached;
  const db: any = await notion.databases.retrieve({ database_id: databaseId });
  const id = db?.data_sources?.[0]?.id;
  if (!id) throw new Error('找不到這個資料庫的資料來源');
  dataSourceCache.set(databaseId, id);
  return id;
}

/** 查出資料庫裡符合條件的全部頁面（自動翻頁） */
export async function queryAllPages(databaseId: string, filter?: any): Promise<any[]> {
  if (!notion) return [];
  const data_source_id = await dataSourceIdOf(databaseId);
  const out: any[] = [];
  let cursor: string | undefined;
  do {
    const res: any = await notion.dataSources.query({ data_source_id, filter, start_cursor: cursor, page_size: 100 } as any);
    out.push(...(res.results || []));
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return out;
}

interface InquiryData {
  name: string;
  email: string;
  company: string;
  service_type: string;
  budget: string;
  message: string;
  created_at: string;
}

function getPriority(budget: string): string {
  if (budget.includes('50 萬以上')) return '高';
  if (budget.includes('30-50 萬') || budget.includes('10-30 萬')) return '中';
  return '低';
}

/** 將 SQLite datetime 格式 (YYYY-MM-DD HH:MM:SS) 轉為 ISO-8601 */
function toISO(dateStr: string): string {
  if (!dateStr) return new Date().toISOString();
  // 如果已經是 ISO 格式就直接回傳
  if (dateStr.includes('T')) return dateStr;
  // SQLite datetime('now','+8 hours') → "2026-03-09 15:30:00"
  // 轉成 "2026-03-09T15:30:00+08:00"
  return dateStr.replace(' ', 'T') + '+08:00';
}

export async function createNotionInquiry(inquiry: InquiryData): Promise<string | null> {
  if (!notion || !NOTION_DB_ID) {
    console.warn('[notion] Notion 未設定，跳過寫入。');
    return null;
  }

  try {
    const priority = getPriority(inquiry.budget);

    const response = await notion.pages.create({
      parent: { database_id: NOTION_DB_ID },
      properties: {
        '姓名': {
          title: [{ text: { content: inquiry.name } }],
        },
        'Email': {
          email: inquiry.email,
        },
        '公司': {
          rich_text: [{ text: { content: inquiry.company || '未填寫' } }],
        },
        '服務類型': {
          select: { name: inquiry.service_type || '其他' },
        },
        '預算': {
          select: { name: inquiry.budget || '再討論' },
        },
        '訊息摘要': {
          rich_text: [{ text: { content: inquiry.message.slice(0, 2000) } }],
        },
        '狀態': {
          select: { name: '新諮詢' },
        },
        '優先級': {
          select: { name: priority },
        },
        '提交時間': {
          date: { start: toISO(inquiry.created_at) },
        },
      },
    });

    console.log(`[notion] 已建立諮詢頁面: ${response.id}`);
    return response.id;
  } catch (err: any) {
    console.error('[notion] 寫入失敗:', err.message);
    if (err.body) console.error('[notion] 詳細錯誤:', JSON.stringify(err.body));
    return null;
  }
}

/** 將「領取免費指南/訂閱」的潛在用戶寫入官網名單 DB */
export async function createNotionSubscriber(opts: { email?: string; name?: string; phone?: string; source: string; createdAt?: string }): Promise<string | null> {
  if (!notion) return null;
  try {
    const { email, name, phone, source, createdAt } = opts;
    const sourceName = source === '部落格訂閱' ? '部落格訂閱' : '官網免費指南';
    const displayName = (name || (email ? email.split('@')[0] : '') || phone || '訪客').slice(0, 80);
    const properties: Record<string, any> = {
      '姓名': { title: [{ text: { content: displayName } }] },
      '來源': { select: { name: sourceName } },
      '狀態': { select: { name: email ? '已寄指南' : '待聯繫' } },
      '時間': { date: { start: toISO(createdAt || '') } },
    };
    if (email) properties['Email'] = { email };
    if (phone) properties['電話'] = { phone_number: phone };
    const response = await notion.pages.create({ parent: { database_id: NOTION_SUBSCRIBERS_DB_ID }, properties });
    console.log(`[notion] 已建立名單頁面: ${response.id}`);
    return response.id;
  } catch (err: any) {
    console.error('[notion] 名單寫入失敗:', err.message);
    return null;
  }
}

/** 將通話預約寫入「📞 通話預約」DB */
export async function createNotionBooking(opts: { name: string; email: string; slotISO: string; topic?: string }): Promise<string | null> {
  if (!notion) return null;
  try {
    const { name, email, slotISO, topic } = opts;
    const response = await notion.pages.create({
      parent: { database_id: NOTION_BOOKING_DB_ID },
      properties: {
        '姓名': { title: [{ text: { content: (name || '訪客').slice(0, 80) } }] },
        'Email': { email },
        '預約時段': { date: { start: slotISO } },
        '主題': { rich_text: [{ text: { content: (topic || '').slice(0, 2000) } }] },
        '狀態': { select: { name: '待進行' } },
        '來源': { select: { name: '官網預約' } },
      },
    });
    console.log(`[notion] 已建立預約頁面: ${response.id}`);
    return response.id;
  } catch (err: any) {
    console.error('[notion] 預約寫入失敗:', err.message);
    return null;
  }
}

/** 取消訂閱：在名單 DB 找到該 Email 的頁面並標記為「退訂」 */
export async function markNotionUnsubscribed(email: string): Promise<boolean> {
  if (!notion) return false;
  try {
    const pages = await queryAllPages(NOTION_SUBSCRIBERS_DB_ID, { property: 'Email', email: { equals: email } });
    for (const pg of pages) {
      await notion.pages.update({ page_id: pg.id, properties: { '狀態': { select: { name: '退訂' } } } });
    }
    return true;
  } catch (err: any) {
    console.error('[notion] 退訂標記失敗:', err.message);
    return false;
  }
}

/** Admin 狀態對應 Notion 狀態 */
const STATUS_TO_NOTION: Record<string, string> = {
  new: '新諮詢',
  contacted: '已聯繫',
  closed: '已結案',
};

/** 更新 Notion 頁面狀態 */
export async function updateNotionStatus(pageId: string, status: string): Promise<boolean> {
  if (!notion) return false;
  const notionStatus = STATUS_TO_NOTION[status];
  if (!notionStatus) return false;

  try {
    await notion.pages.update({
      page_id: pageId,
      properties: {
        '狀態': { select: { name: notionStatus } },
      },
    });
    console.log(`[notion] 已更新頁面 ${pageId} 狀態為 ${notionStatus}`);
    return true;
  } catch (err: any) {
    console.error('[notion] 更新狀態失敗:', err.message);
    return false;
  }
}

/** 檢查 Notion 整合是否啟用 */
export function isNotionEnabled(): boolean {
  return !!(notion && NOTION_DB_ID);
}
