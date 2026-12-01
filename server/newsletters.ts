// ─── 會員信件（後台寫信或網誌彙整，老J 審核後才寄）──────────────────────────────
// 流程：草稿 → 寄測試信給自己（狀態變「待審核」）→ 老J 在後台按「審核通過並寄出」才真的寄給全部訂閱者。
// 測試信寄出後又改內容，會退回草稿，要重寄測試信才能再審核，確保寄出去的就是老J 看過的版本。
import type { Express, RequestHandler } from 'express';
import db from './db.js';
import { enqueueMailJob, sleep, MAIL_GAP_MS } from './mailQueue.js';
import { newsletterHtml, sendNewsletterEmail, canSendMail, type DigestItem, type NewsletterContent } from './mailer.js';

interface NewsletterRow {
  id: number;
  subject: string;
  intro: string;
  body_html: string;
  post_ids: string;
  source: string;
  notion_page_id: string;
  status: string;
  test_sent_to: string;
  test_sent_at: string | null;
  approved_at: string | null;
  sent_at: string | null;
  total: number;
  sent_ok: number;
  sent_fail: number;
  created_at: string;
  updated_at: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOURCES = ['manual', 'digest', 'notion'];
const appUrl = () => (process.env.APP_URL || 'https://www.oldjailab.com').replace(/\/$/, '');

function parseIds(v: unknown): number[] {
  let arr: unknown = v;
  if (typeof v === 'string') { try { arr = JSON.parse(v || '[]'); } catch { arr = []; } }
  if (!Array.isArray(arr)) return [];
  const out: number[] = [];
  for (const x of arr) {
    const n = Number(x);
    if (Number.isInteger(n) && n > 0 && !out.includes(n)) out.push(n);
  }
  return out.slice(0, 20);
}

/** 依文章 id 取出卡片資料（照選取順序），並列出還沒發布或找不到的 id */
function loadItems(ids: number[]): { items: DigestItem[]; unpublished: number[]; missing: number[] } {
  const stmt = db.prepare('SELECT id, title, slug, excerpt, cover_image, category, status FROM blog_posts WHERE id = ?');
  const items: DigestItem[] = [];
  const unpublished: number[] = [];
  const missing: number[] = [];
  for (const id of ids) {
    const p = stmt.get(id) as any;
    if (!p) { missing.push(id); continue; }
    if (p.status !== 'published') unpublished.push(id);
    items.push({
      title: p.title,
      excerpt: p.excerpt || '',
      coverImage: p.cover_image || '',
      category: p.category || '',
      postUrl: `${appUrl()}/blog/${encodeURIComponent(p.slug)}`,
    });
  }
  return { items, unpublished, missing };
}

function contentOf(row: { subject: string; intro: string; body_html: string; post_ids: string | number[] }) {
  const { items, unpublished, missing } = loadItems(parseIds(row.post_ids));
  const content: NewsletterContent = {
    intro: row.intro || '',
    bodyHtml: row.body_html || '',
    items,
    title: row.subject || '老 J AI 實驗室',
  };
  return { content, unpublished, missing };
}

const isEmpty = (c: NewsletterContent) => !c.intro.trim() && !c.bodyHtml.replace(/<[^>]+>/g, '').trim() && !/<img/i.test(c.bodyHtml) && c.items.length === 0;

export function registerNewsletterRoutes(app: Express, adminAuth: RequestHandler) {
  // 伺服器重啟時，寄到一半的信件改成「寄送中斷」，老J 可以在後台按「繼續寄送」
  const stuck = db.prepare("UPDATE newsletters SET status = 'interrupted', updated_at = datetime('now', '+8 hours') WHERE status = 'sending'").run();
  if (stuck.changes) console.log(`[newsletter] ${stuck.changes} 封寄到一半的信件已標記為寄送中斷`);

  const getRow = (id: unknown) => db.prepare('SELECT * FROM newsletters WHERE id = ?').get(Number(id)) as NewsletterRow | undefined;
  const subscriberCount = () => (db.prepare('SELECT COUNT(*) AS c FROM subscribers').get() as { c: number }).c;
  const skippedCount = (id: number) => (db.prepare("SELECT COUNT(*) AS c FROM newsletter_sends WHERE newsletter_id = ? AND status = 'skipped'").get(id) as { c: number }).c;
  const defaultTestTo = () => process.env.ADMIN_EMAIL || process.env.SMTP_USER || '';
  const detail = (row: NewsletterRow) => ({ ...row, post_ids: parseIds(row.post_ids), recipients: subscriberCount(), skipped: skippedCount(row.id) });

  const refreshCounts = (id: number) => {
    const r = db.prepare(
      `SELECT SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS ok,
              SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS fail,
              COUNT(*) AS total
       FROM newsletter_sends WHERE newsletter_id = ?`
    ).get(id) as { ok: number | null; fail: number | null; total: number };
    db.prepare('UPDATE newsletters SET sent_ok = ?, sent_fail = ?, total = ? WHERE id = ?').run(r.ok || 0, r.fail || 0, r.total || 0, id);
  };

  const running = new Set<number>();

  async function processSends(id: number) {
    const row = getRow(id);
    if (!row) return;
    const { content } = contentOf(row);
    const pending = db.prepare("SELECT id, email FROM newsletter_sends WHERE newsletter_id = ? AND status = 'pending' ORDER BY id").all(id) as { id: number; email: string }[];
    console.log(`[newsletter] #${id}「${row.subject}」開始寄送，待寄 ${pending.length} 封`);
    const mark = db.prepare("UPDATE newsletter_sends SET status = ?, error = ?, sent_at = datetime('now', '+8 hours') WHERE id = ?");
    const stillSubscribed = db.prepare('SELECT 1 FROM subscribers WHERE email = ?');
    for (const r of pending) {
      if (!stillSubscribed.get(r.email)) { mark.run('skipped', '已取消訂閱', r.id); continue; }
      try {
        await sendNewsletterEmail(r.email, row.subject, content);
        mark.run('sent', '', r.id);
      } catch (e: any) {
        mark.run('failed', String(e?.message || e).slice(0, 300), r.id);
        console.error(`[newsletter] #${id} 寄送失敗 ${r.email}:`, e?.message || e);
      }
      refreshCounts(id);
      await sleep(MAIL_GAP_MS);
    }
    refreshCounts(id);
    db.prepare("UPDATE newsletters SET status = 'sent', sent_at = datetime('now', '+8 hours'), updated_at = datetime('now', '+8 hours') WHERE id = ?").run(id);
    const fin = getRow(id);
    console.log(`[newsletter] #${id} 寄送完成：成功 ${fin?.sent_ok ?? 0}、失敗 ${fin?.sent_fail ?? 0}`);
  }

  function startJob(id: number) {
    running.add(id);
    enqueueMailJob(`newsletter#${id}`, () => processSends(id)).finally(() => running.delete(id));
  }

  app.get('/api/admin/newsletters', adminAuth, (_req, res) => {
    const rows = db.prepare(
      `SELECT id, subject, source, status, total, sent_ok, sent_fail, test_sent_to, test_sent_at, approved_at, sent_at, created_at, updated_at
       FROM newsletters ORDER BY id DESC`
    ).all();
    res.json({ newsletters: rows, subscribers: subscriberCount(), defaultTestTo: defaultTestTo(), canSend: canSendMail() });
  });

  app.get('/api/admin/newsletters/:id', adminAuth, (req, res) => {
    const row = getRow(req.params.id);
    if (!row) { res.status(404).json({ error: '找不到這封信件。' }); return; }
    res.json(detail(row));
  });

  // 不存檔，用目前填的內容產生預覽
  app.post('/api/admin/newsletters/render', adminAuth, (req, res) => {
    const b = req.body ?? {};
    const { content, unpublished, missing } = contentOf({
      subject: String(b.subject || ''), intro: String(b.intro || ''), body_html: String(b.body_html || ''), post_ids: parseIds(b.post_ids),
    });
    res.json({ html: newsletterHtml(content, 'preview@example.com'), recipients: subscriberCount(), unpublished, missing });
  });

  app.post('/api/admin/newsletters', adminAuth, (req, res) => {
    const b = req.body ?? {};
    const r = db.prepare(
      'INSERT INTO newsletters (subject, intro, body_html, post_ids, source, notion_page_id) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      String(b.subject || '').slice(0, 200), String(b.intro || ''), String(b.body_html || ''),
      JSON.stringify(parseIds(b.post_ids)), SOURCES.includes(b.source) ? b.source : 'manual', String(b.notion_page_id || ''),
    );
    res.json(detail(getRow(r.lastInsertRowid)!));
  });

  app.put('/api/admin/newsletters/:id', adminAuth, (req, res) => {
    const row = getRow(req.params.id);
    if (!row) { res.status(404).json({ error: '找不到這封信件。' }); return; }
    if (!['draft', 'pending_review'].includes(row.status)) { res.status(409).json({ error: '寄送中或已寄出的信件不能再修改。' }); return; }
    const b = req.body ?? {};
    const next = {
      subject: b.subject !== undefined ? String(b.subject).slice(0, 200) : row.subject,
      intro: b.intro !== undefined ? String(b.intro) : row.intro,
      body_html: b.body_html !== undefined ? String(b.body_html) : row.body_html,
      post_ids: b.post_ids !== undefined ? JSON.stringify(parseIds(b.post_ids)) : row.post_ids,
    };
    const changed = next.subject !== row.subject || next.intro !== row.intro || next.body_html !== row.body_html || next.post_ids !== row.post_ids;
    db.prepare(
      `UPDATE newsletters SET subject = ?, intro = ?, body_html = ?, post_ids = ?,
         status = CASE WHEN ? THEN 'draft' ELSE status END,
         test_sent_at = CASE WHEN ? THEN NULL ELSE test_sent_at END,
         updated_at = datetime('now', '+8 hours')
       WHERE id = ?`
    ).run(next.subject, next.intro, next.body_html, next.post_ids, changed ? 1 : 0, changed ? 1 : 0, row.id);
    res.json(detail(getRow(row.id)!));
  });

  app.delete('/api/admin/newsletters/:id', adminAuth, (req, res) => {
    const row = getRow(req.params.id);
    if (!row) { res.status(404).json({ error: '找不到這封信件。' }); return; }
    if (row.status === 'sending' || running.has(row.id)) { res.status(409).json({ error: '寄送中的信件不能刪除。' }); return; }
    db.prepare('DELETE FROM newsletter_sends WHERE newsletter_id = ?').run(row.id);
    db.prepare('DELETE FROM newsletters WHERE id = ?').run(row.id);
    res.json({ success: true });
  });

  // 寄測試信給自己 → 狀態變「待審核」
  app.post('/api/admin/newsletters/:id/test', adminAuth, async (req, res) => {
    const row = getRow(req.params.id);
    if (!row) { res.status(404).json({ error: '找不到這封信件。' }); return; }
    if (!['draft', 'pending_review'].includes(row.status)) { res.status(409).json({ error: '寄送中或已寄出的信件不能再寄測試信。' }); return; }
    if (!canSendMail()) { res.status(503).json({ error: '伺服器沒有設定寄信帳號（SMTP），無法寄信。' }); return; }
    const to = String(req.body?.to || defaultTestTo()).trim();
    if (!EMAIL_RE.test(to)) { res.status(400).json({ error: '請填測試收件信箱。' }); return; }
    if (!row.subject.trim()) { res.status(400).json({ error: '請先填主旨。' }); return; }
    const { content, missing } = contentOf(row);
    if (missing.length) { res.status(400).json({ error: `有文章找不到：#${missing.join('、#')}` }); return; }
    if (isEmpty(content)) { res.status(400).json({ error: '信件內容是空的。' }); return; }
    try {
      await sendNewsletterEmail(to, `[測試] ${row.subject}`, content, '測試信');
      db.prepare("UPDATE newsletters SET status = 'pending_review', test_sent_to = ?, test_sent_at = datetime('now', '+8 hours'), updated_at = datetime('now', '+8 hours') WHERE id = ?").run(to, row.id);
      res.json(detail(getRow(row.id)!));
    } catch (e: any) {
      res.status(500).json({ error: `測試信寄送失敗：${e?.message || e}` });
    }
  });

  // 老J 審核通過並寄出：快照當下的訂閱者，排進寄信佇列一封一封寄
  app.post('/api/admin/newsletters/:id/send', adminAuth, (req, res) => {
    const row = getRow(req.params.id);
    if (!row) { res.status(404).json({ error: '找不到這封信件。' }); return; }
    if (row.status !== 'pending_review') { res.status(409).json({ error: '要先寄測試信給自己看過（狀態是「待審核」）才能審核寄出。' }); return; }
    if (req.body?.confirm !== true) { res.status(400).json({ error: '缺少寄出確認。' }); return; }
    if (!canSendMail()) { res.status(503).json({ error: '伺服器沒有設定寄信帳號（SMTP），無法寄信。' }); return; }
    if (running.size > 0) { res.status(409).json({ error: '另一封信正在寄送中，請等寄完再寄。' }); return; }
    const { unpublished, missing } = contentOf(row);
    if (missing.length) { res.status(400).json({ error: `有文章找不到：#${missing.join('、#')}` }); return; }
    if (unpublished.length) { res.status(400).json({ error: `有文章還沒發布：#${unpublished.join('、#')}，先發布再寄。` }); return; }
    const subs = db.prepare('SELECT email FROM subscribers ORDER BY id').all() as { email: string }[];
    if (subs.length === 0) { res.status(400).json({ error: '目前沒有訂閱者。' }); return; }
    const ins = db.prepare('INSERT OR IGNORE INTO newsletter_sends (newsletter_id, email) VALUES (?, ?)');
    db.transaction(() => { for (const s of subs) ins.run(row.id, s.email); })();
    db.prepare("UPDATE newsletters SET status = 'sending', approved_at = datetime('now', '+8 hours'), updated_at = datetime('now', '+8 hours') WHERE id = ?").run(row.id);
    refreshCounts(row.id);
    console.log(`[newsletter] #${row.id}「${row.subject}」審核通過，排入寄送 ${subs.length} 封`);
    res.json(detail(getRow(row.id)!));
    startJob(row.id);
  });

  // 寄到一半伺服器重啟 → 繼續寄還沒寄的
  app.post('/api/admin/newsletters/:id/resume', adminAuth, (req, res) => {
    const row = getRow(req.params.id);
    if (!row) { res.status(404).json({ error: '找不到這封信件。' }); return; }
    if (row.status !== 'interrupted') { res.status(409).json({ error: '只有寄送中斷的信件可以繼續寄。' }); return; }
    if (!canSendMail()) { res.status(503).json({ error: '伺服器沒有設定寄信帳號（SMTP），無法寄信。' }); return; }
    if (running.size > 0) { res.status(409).json({ error: '另一封信正在寄送中，請等寄完再寄。' }); return; }
    db.prepare("UPDATE newsletters SET status = 'sending', updated_at = datetime('now', '+8 hours') WHERE id = ?").run(row.id);
    res.json(detail(getRow(row.id)!));
    startJob(row.id);
  });

  // 已寄出但有失敗的 → 只重寄失敗的那幾封
  app.post('/api/admin/newsletters/:id/retry-failed', adminAuth, (req, res) => {
    const row = getRow(req.params.id);
    if (!row) { res.status(404).json({ error: '找不到這封信件。' }); return; }
    if (row.status !== 'sent' || row.sent_fail === 0) { res.status(409).json({ error: '沒有需要重寄的信。' }); return; }
    if (!canSendMail()) { res.status(503).json({ error: '伺服器沒有設定寄信帳號（SMTP），無法寄信。' }); return; }
    if (running.size > 0) { res.status(409).json({ error: '另一封信正在寄送中，請等寄完再寄。' }); return; }
    db.prepare("UPDATE newsletter_sends SET status = 'pending', error = '' WHERE newsletter_id = ? AND status = 'failed'").run(row.id);
    db.prepare("UPDATE newsletters SET status = 'sending', updated_at = datetime('now', '+8 hours') WHERE id = ?").run(row.id);
    refreshCounts(row.id);
    res.json(detail(getRow(row.id)!));
    startJob(row.id);
  });
}
