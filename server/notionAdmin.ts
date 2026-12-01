// ─── 後台「Notion 連動」：連線與同步狀態、補同步、把 Notion 頁面匯入成信件或網誌草稿 ─────
// 匯入只建「草稿」：信件草稿要老J 審核才寄，網誌草稿要老J 自己發布。
// Notion 頁面要先在 Notion 分享給這個整合（頁面右上角 ⋯ → 連線／Connections），API 才讀得到。
import type { Express, RequestHandler } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import db from './db.js';
import { getNotionClient, NOTION_DATABASES, queryAllPages, dataSourceIdOf, createNotionSubscriber, createNotionInquiry } from './notion.js';
import { slugifyAscii } from './slug-migration.js';
import { sleep } from './mailQueue.js';

const NOTION_GAP_MS = 350; // Notion API 每秒約 3 次，寫入時間隔一下

const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (rich: any[] = []) => (rich || []).map((r: any) => r?.plain_text || '').join('');

/** Notion rich text → HTML（粗體、斜體、刪除線、底線、行內程式碼、連結） */
function richToHtml(rich: any[] = []): string {
  return (rich || []).map((r: any) => {
    let s = esc(r?.plain_text || '').replace(/\n/g, '<br>');
    const a = r?.annotations || {};
    if (a.code) s = `<code>${s}</code>`;
    if (a.bold) s = `<strong>${s}</strong>`;
    if (a.italic) s = `<em>${s}</em>`;
    if (a.strikethrough) s = `<s>${s}</s>`;
    if (a.underline) s = `<u>${s}</u>`;
    let href: string = r?.href || r?.text?.link?.url || '';
    if (href.startsWith('/')) href = `https://www.notion.so${href}`;
    if (href) s = `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${s}</a>`;
    return s;
  }).join('');
}

/** 頁面標題（找 type 是 title 的屬性） */
function pageTitle(page: any): string {
  const props = page?.properties || {};
  for (const k of Object.keys(props)) {
    if (props[k]?.type === 'title') return plain(props[k].title).trim();
  }
  return '';
}

/** 讀頁面屬性的文字（rich_text／title／select／multi_select／url） */
function propText(page: any, names: string[]): string {
  const props = page?.properties || {};
  for (const n of names) {
    const p = props[n];
    if (!p) continue;
    if (p.type === 'rich_text') return plain(p.rich_text).trim();
    if (p.type === 'title') return plain(p.title).trim();
    if (p.type === 'select') return p.select?.name || '';
    if (p.type === 'multi_select') return (p.multi_select || []).map((x: any) => x.name).join(',');
    if (p.type === 'url') return p.url || '';
  }
  return '';
}

/** 從 Notion 網址或 ID 取出頁面 ID（網址最後一段的 32 碼；?v= 後面是資料庫檢視，不算） */
export function parsePageId(input: string): string {
  const pathPart = String(input || '').trim().split('?')[0].split('#')[0];
  const uuid = pathPart.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi);
  if (uuid) return uuid[uuid.length - 1].toLowerCase();
  const hex = pathPart.match(/[0-9a-f]{32}/gi);
  if (!hex) return '';
  const id = hex[hex.length - 1].toLowerCase();
  return `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`;
}

const normId = (id: unknown) => String(id || '').replace(/-/g, '').toLowerCase();
// 名單資料庫裡「來源」是官網的值（同一個資料庫也有鈴聲工具寫進來的名單）
const SITE_SOURCES = new Set(['官網免費指南', '部落格訂閱']);

export function registerNotionAdminRoutes(app: Express, adminAuth: RequestHandler, uploadsDir: string) {
  const subsDb = NOTION_DATABASES.find(d => d.key === 'subscribers')?.id || '';

  /** 三個名單資料庫（諮詢、訂閱、預約）的 database id 與 data source id：裡面的頁面是潛在客戶資料，不列在匯入清單 */
  let leadParentIds: Set<string> | null = null;
  async function getLeadParentIds(): Promise<Set<string>> {
    if (leadParentIds) return leadParentIds;
    const ids = new Set<string>();
    for (const d of NOTION_DATABASES) {
      if (!d.id) continue;
      ids.add(normId(d.id));
      try { ids.add(normId(await dataSourceIdOf(d.id))); } catch { /* 讀不到就只用 database id 比對 */ }
    }
    leadParentIds = ids;
    return ids;
  }

  /** 圖片轉存到 /uploads（Notion 上傳的圖片網址一小時後失效）；失敗就保留原網址 */
  async function rehostImage(url: string): Promise<string> {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const type = (r.headers.get('content-type') || '').split(';')[0].trim();
      const ext = ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp' } as Record<string, string>)[type];
      if (!ext) throw new Error(`不支援的圖片格式 ${type || '未知'}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 10 * 1024 * 1024) throw new Error('圖片超過 10MB');
      const name = `notion-${Date.now()}-${crypto.randomBytes(3).toString('hex')}${ext}`;
      fs.writeFileSync(path.join(uploadsDir, name), buf);
      return `/uploads/${name}`;
    } catch (e: any) {
      console.warn('[notion-import] 圖片轉存失敗，保留原網址:', e?.message || e);
      return url;
    }
  }

  async function listChildren(blockId: string): Promise<any[]> {
    const notion = getNotionClient()!;
    const out: any[] = [];
    let cursor: string | undefined;
    do {
      const res: any = await notion.blocks.children.list({ block_id: blockId, start_cursor: cursor, page_size: 100 });
      out.push(...(res.results || []));
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor);
    return out;
  }

  /** Notion 區塊 → HTML（只用 h2／h3，圖片轉存；子頁面、資料庫不展開）。rehost=false 時圖片保留原網址（試轉用） */
  async function blocksToHtml(blockId: string, images: string[], depth = 0, rehost = true): Promise<string> {
    if (depth > 4) return '';
    const blocks = await listChildren(blockId);
    let html = '';
    let listTag: 'ul' | 'ol' | null = null;
    const closeList = () => { if (listTag) { html += `</${listTag}>`; listTag = null; } };
    for (const b of blocks) {
      const t: string = b.type;
      const v: any = b[t] || {};
      const text = richToHtml(v.rich_text);
      if (t === 'table') {
        closeList();
        const rows = await listChildren(b.id);
        const cells = (r: any, tag: string) => (r.table_row?.cells || []).map((c: any) => `<${tag}>${richToHtml(c)}</${tag}>`).join('');
        html += '<table>' + rows.map((r: any, i: number) => `<tr>${cells(r, i === 0 && v.has_column_header ? 'th' : 'td')}</tr>`).join('') + '</table>';
        continue;
      }
      const kids = b.has_children && !['child_page', 'child_database'].includes(t) ? await blocksToHtml(b.id, images, depth + 1, rehost) : '';
      if (t === 'bulleted_list_item' || t === 'numbered_list_item') {
        const want = t === 'bulleted_list_item' ? 'ul' : 'ol';
        if (listTag !== want) { closeList(); html += `<${want}>`; listTag = want; }
        html += `<li>${text}${kids}</li>`;
        continue;
      }
      closeList();
      switch (t) {
        case 'paragraph': html += (text ? `<p>${text}</p>` : '') + kids; break;
        case 'heading_1':
        case 'heading_2': html += `<h2>${text}</h2>${kids}`; break;
        case 'heading_3': html += `<h3>${text}</h3>${kids}`; break;
        case 'quote': html += `<blockquote>${text}${kids}</blockquote>`; break;
        case 'callout': html += `<blockquote>${v.icon?.emoji ? `${esc(v.icon.emoji)} ` : ''}${text}${kids}</blockquote>`; break;
        case 'to_do': html += `<p>${v.checked ? '☑' : '☐'} ${text}</p>${kids}`; break;
        case 'toggle': html += `<p><strong>${text}</strong></p>${kids}`; break;
        case 'divider': html += '<hr>'; break;
        case 'code': html += `<pre><code>${esc(plain(v.rich_text))}</code></pre>`; break;
        case 'image': {
          const src: string = v.type === 'file' ? v.file?.url : v.external?.url;
          if (!src) break;
          const url = rehost ? await rehostImage(src) : src;
          images.push(url);
          html += `<img class="rounded-xl my-4 max-w-full" src="${esc(url)}" alt="${esc(plain(v.caption))}">`;
          if (v.caption?.length) html += `<p><em>${richToHtml(v.caption)}</em></p>`;
          break;
        }
        case 'video':
        case 'embed':
        case 'bookmark':
        case 'link_preview':
        case 'file':
        case 'pdf': {
          const u: string = v.url || v.external?.url || v.file?.url || '';
          if (u) html += `<p><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t === 'video' ? '▶ 觀看影片' : `🔗 ${esc(plain(v.caption) || u)}`}</a></p>`;
          break;
        }
        default: html += kids; // column_list、column、synced_block 等容器：只取裡面的內容
      }
    }
    closeList();
    return html;
  }

  // 連線與同步狀態
  app.get('/api/admin/notion/status', adminAuth, async (_req, res) => {
    const notion = getNotionClient();
    const localSubs = db.prepare('SELECT email FROM subscribers').all() as { email: string }[];
    const inq = db.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN notion_page_id IS NULL OR notion_page_id = '' THEN 1 ELSE 0 END) AS unsynced FROM inquiries").get() as { total: number; unsynced: number | null };
    const out: any = {
      enabled: !!notion,
      bot: null,
      databases: [],
      subscribers: { local: localSubs.length },
      inquiries: { local: inq.total, unsynced: inq.unsynced || 0 },
    };
    if (!notion) { res.json(out); return; }
    try {
      const me: any = await notion.users.me({});
      out.bot = { name: me?.name || '', workspace: me?.bot?.workspace_name || '' };
    } catch (e: any) { out.botError = e?.message || String(e); }
    for (const d of NOTION_DATABASES) {
      if (!d.id) { out.databases.push({ key: d.key, label: d.label, ok: false, error: '沒有設定資料庫 ID' }); continue; }
      try {
        const r: any = await notion.databases.retrieve({ database_id: d.id });
        out.databases.push({ key: d.key, label: d.label, ok: true, title: plain(r?.title), url: r?.url || '' });
      } catch (e: any) {
        out.databases.push({ key: d.key, label: d.label, ok: false, error: e?.message || String(e) });
      }
    }
    try {
      const pages = await queryAllPages(subsDb);
      const notionEmails = new Set<string>();
      const sources: Record<string, number> = {};
      const siteActive: string[] = []; // 來源是官網、狀態不是退訂的 email
      for (const p of pages) {
        const src = p?.properties?.['來源']?.select?.name || '（未填）';
        sources[src] = (sources[src] || 0) + 1;
        const em = String(p?.properties?.Email?.email || '').toLowerCase();
        if (!em) continue;
        notionEmails.add(em);
        if (SITE_SOURCES.has(src) && p?.properties?.['狀態']?.select?.name !== '退訂') siteActive.push(em);
      }
      const localSet = new Set(localSubs.map(s => s.email.toLowerCase()));
      out.subscribers = {
        local: localSubs.length,
        notion: pages.length,
        sources,
        missingInNotion: localSubs.filter(s => !notionEmails.has(s.email.toLowerCase())).length,
        // 官網名單已經沒有（退訂或被後台刪除）、Notion 卻還沒標「退訂」的官網來源名單
        siteNotLocal: siteActive.filter(em => !localSet.has(em)).length,
      };
    } catch (e: any) {
      out.subscribers = { local: localSubs.length, error: e?.message || String(e) };
    }
    res.json(out);
  });

  // 補同步：官網有、Notion 名單沒有的訂閱者 → 建到 Notion
  let syncingSubs = false;
  app.post('/api/admin/notion/sync/subscribers', adminAuth, async (_req, res) => {
    if (!getNotionClient()) { res.status(400).json({ error: 'Notion 沒有設定。' }); return; }
    if (syncingSubs) { res.status(409).json({ error: '正在同步中。' }); return; }
    syncingSubs = true;
    try {
      const pages = await queryAllPages(subsDb);
      const have = new Set(pages.map(p => String(p?.properties?.Email?.email || '').toLowerCase()).filter(Boolean));
      const local = db.prepare('SELECT email, name, phone, source, created_at FROM subscribers ORDER BY id').all() as any[];
      const missing = local.filter(s => s.email && !have.has(String(s.email).toLowerCase()));
      let created = 0, failed = 0;
      for (const s of missing) {
        const id = await createNotionSubscriber({ email: s.email, name: s.name || undefined, phone: s.phone || undefined, source: s.source || 'website', createdAt: s.created_at });
        if (id) created++; else failed++;
        await sleep(NOTION_GAP_MS);
      }
      console.log(`[notion-sync] 訂閱者補同步：缺 ${missing.length}，建立 ${created}，失敗 ${failed}`);
      res.json({ checked: local.length, missing: missing.length, created, failed });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || String(e) });
    } finally {
      syncingSubs = false;
    }
  });

  // 補同步：還沒寫進 Notion 的合作諮詢
  let syncingInq = false;
  app.post('/api/admin/notion/sync/inquiries', adminAuth, async (_req, res) => {
    if (!getNotionClient()) { res.status(400).json({ error: 'Notion 沒有設定。' }); return; }
    if (syncingInq) { res.status(409).json({ error: '正在同步中。' }); return; }
    syncingInq = true;
    try {
      const rows = db.prepare("SELECT * FROM inquiries WHERE notion_page_id IS NULL OR notion_page_id = '' ORDER BY id").all() as any[];
      let created = 0, failed = 0;
      for (const q of rows) {
        const pageId = await createNotionInquiry({
          name: q.name, email: q.email, company: q.company || '', service_type: q.service_type || '',
          budget: q.budget || '', message: q.message || '', created_at: q.created_at,
        });
        if (pageId) { db.prepare('UPDATE inquiries SET notion_page_id = ? WHERE id = ?').run(pageId, q.id); created++; } else failed++;
        await sleep(NOTION_GAP_MS);
      }
      console.log(`[notion-sync] 諮詢補同步：${rows.length} 筆，建立 ${created}，失敗 ${failed}`);
      res.json({ total: rows.length, created, failed });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || String(e) });
    } finally {
      syncingInq = false;
    }
  });

  // 列出整合讀得到的 Notion 頁面（最近編輯的在前）
  app.get('/api/admin/notion/pages', adminAuth, async (req, res) => {
    const notion = getNotionClient();
    if (!notion) { res.status(400).json({ error: 'Notion 沒有設定。' }); return; }
    try {
      const q = String(req.query.q || '').trim();
      const leadIds = await getLeadParentIds();
      const found: any[] = [];
      let cursor: string | undefined;
      // 搜尋結果裡多半是名單資料庫的資料列，往後多翻幾頁，排除後最多回 30 個內容頁
      for (let i = 0; i < 5 && found.length < 30; i++) {
        const r: any = await notion.search({
          ...(q ? { query: q } : {}),
          filter: { property: 'object', value: 'page' },
          sort: { direction: 'descending', timestamp: 'last_edited_time' },
          page_size: 100,
          ...(cursor ? { start_cursor: cursor } : {}),
        } as any);
        for (const p of r.results || []) {
          const parentIds = [p.parent?.database_id, p.parent?.data_source_id].filter(Boolean).map(normId);
          if (parentIds.some(id => leadIds.has(id))) continue;
          // 有 Email／電話欄位的是名單類資料列（其他名單資料庫也一樣），不是寫信、寫文章用的內容頁
          const propTypes = Object.values(p.properties || {}).map((x: any) => x?.type);
          if (propTypes.includes('email') || propTypes.includes('phone_number')) continue;
          found.push(p);
          if (found.length >= 30) break;
        }
        if (!r.has_more) break;
        cursor = r.next_cursor;
      }
      res.json(found.map((p: any) => ({
        id: p.id,
        title: pageTitle(p) || '未命名',
        url: p.url || '',
        icon: p.icon?.type === 'emoji' ? p.icon.emoji : '',
        last_edited_time: p.last_edited_time,
        in_database: p.parent?.type === 'database_id' || p.parent?.type === 'data_source_id',
      })));
    } catch (e: any) {
      res.status(500).json({ error: e?.message || String(e) });
    }
  });

  // 匯入：Notion 頁面 → 信件草稿（target=newsletter）或網誌草稿（target=blog）
  // dryRun=true：只試轉、回傳 HTML，不存檔也不轉存圖片
  app.post('/api/admin/notion/import', adminAuth, async (req, res) => {
    const notion = getNotionClient();
    if (!notion) { res.status(400).json({ error: 'Notion 沒有設定。' }); return; }
    const target = req.body?.target;
    if (target !== 'newsletter' && target !== 'blog') { res.status(400).json({ error: 'target 只能是 newsletter 或 blog。' }); return; }
    const pageId = parsePageId(String(req.body?.page || ''));
    if (!pageId) { res.status(400).json({ error: '看不懂這個 Notion 網址或頁面 ID。' }); return; }
    try {
      const page: any = await notion.pages.retrieve({ page_id: pageId });
      const title = pageTitle(page) || '未命名';
      const images: string[] = [];
      const dryRun = req.body?.dryRun === true;
      const html = await blocksToHtml(pageId, images, 0, !dryRun);
      const empty = !html.replace(/<[^>]+>/g, '').trim() && images.length === 0;
      if (dryRun) {
        res.json({ dryRun: true, target, title, html, images: images.length, empty });
        return;
      }
      if (empty) {
        res.status(400).json({ error: '這個頁面沒有內文可以匯入（內容可能寫在資料庫欄位裡）。請把信件或文章寫在 Notion 頁面的本文，再匯入。' });
        return;
      }

      if (target === 'newsletter') {
        const r = db.prepare(
          "INSERT INTO newsletters (subject, intro, body_html, post_ids, source, notion_page_id) VALUES (?, ?, ?, '[]', 'notion', ?)"
        ).run(title.slice(0, 200), propText(page, ['開場', '開場白', 'intro']), html, pageId);
        console.log(`[notion-import] 「${title}」→ 信件草稿 #${r.lastInsertRowid}`);
        res.json({ type: 'newsletter', id: Number(r.lastInsertRowid), title, images: images.length });
        return;
      }

      // 網誌草稿：封面用 Notion 頁面封面或第一張圖；摘要用「摘要」屬性或第一段
      const coverSrc: string = page.cover?.type === 'file' ? page.cover.file?.url : page.cover?.external?.url;
      const cover = coverSrc ? await rehostImage(coverSrc) : (images[0] || '');
      const firstPara = ((html.match(/<p>([\s\S]*?)<\/p>/) || [])[1] || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ');
      const excerpt = (propText(page, ['摘要', 'excerpt']) || firstPara).trim().slice(0, 150);
      const category = propText(page, ['分類', 'category']) || '一般';
      const tags = propText(page, ['標籤', 'tags']).split(',').map(s => s.trim()).filter(Boolean);
      const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const base = slugifyAscii(propText(page, ['網址代稱', 'slug'])) || slugifyAscii(title) || `post-${datePart}-${crypto.randomBytes(2).toString('hex')}`;
      let slug = base;
      for (let n = 2; db.prepare('SELECT 1 FROM blog_posts WHERE slug = ?').get(slug); n++) slug = `${base}-${n}`;
      const r = db.prepare(
        `INSERT INTO blog_posts (title, slug, excerpt, content, cover_image, category, tags, status, author)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', '老J')`
      ).run(title, slug, excerpt, html, cover, category, JSON.stringify(tags));
      console.log(`[notion-import] 「${title}」→ 網誌草稿 #${r.lastInsertRowid}（${slug}）`);
      res.json({ type: 'blog', id: Number(r.lastInsertRowid), title, slug, images: images.length });
    } catch (e: any) {
      if (e?.code === 'object_not_found') {
        res.status(404).json({ error: '讀不到這個頁面。請在 Notion 把頁面分享給這個整合：頁面右上角 ⋯ → 連線（Connections）→ 選官網的整合。' });
        return;
      }
      res.status(500).json({ error: e?.message || String(e) });
    }
  });
}
