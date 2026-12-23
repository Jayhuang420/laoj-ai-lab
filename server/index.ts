import './logMask.js'; // 一定要放第一個：之後所有紀錄裡的信箱都會被遮罩
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import db from './db.js';
import { sendEbookEmail, sendInquiryConfirmation, sendAdminNotification, sendNewPostNotification, sendBookingEmails, sendDigestEmail, digestHtml, type DigestItem } from './mailer.js';
import { enqueueMailJob, sleep, MAIL_GAP_MS } from './mailQueue.js';
import { registerNewsletterRoutes } from './newsletters.js';
import { registerNotionAdminRoutes } from './notionAdmin.js';
import { registerGa4Routes } from './ga4.js';
import { registerPortalyWebhook } from './portaly.js';
import { createNotionInquiry, updateNotionStatus, isNotionEnabled, createNotionSubscriber, markNotionUnsubscribed, createNotionBooking } from './notion.js';
import { notifyDiscordLead, notifyDiscordBooking } from './discord.js';
import { generateSlots, isValidSlot, slotLabel, buildICS } from './booking.js';
import { runSlugMigration, recordSlugChange, resolveSlugRedirect, slugifyAscii } from './slug-migration.js';
import { runContentMigration } from './content-migration.js';
import { DEFAULTS as HOME_DEFAULTS } from '../src/content/homeDefaults.js';
import { toPublicLiveEvent } from '../src/lib/eventBanner.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', true);
const PORT = Number(process.env.PORT) || Number(process.env.API_PORT) || 4000;
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Multer config for profile image upload
const profileUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `profile-image-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    const allowed = /\.(jpg|jpeg|png|webp|gif)$/i;
    if (allowed.test(path.extname(file.originalname))) cb(null, true);
    else cb(new Error('只支援 jpg, png, webp, gif 圖片格式'));
  },
});

// 部落格 slug 英文化遷移（idempotent，啟動時執行一次）
runSlugMigration(db);

// 完整課程停售：換掉資料庫裡仍提到它的首頁文字（idempotent，只換完全相同的舊句子）
runContentMigration(db);

// Portaly 商品 Webhook → Discord：要放在 express.json() 之前，驗簽章需要原始內容
registerPortalyWebhook(app);

app.use(express.json());

// ─── Canonical Host: oldjailab.com → www.oldjailab.com（301，SEO 統一網域）──
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { next(); return; }
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0].toLowerCase();
  if (host === 'oldjailab.com') {
    res.redirect(301, `https://www.oldjailab.com${req.originalUrl}`);
    return;
  }
  next();
});

// ─── Serve uploaded files (before Vite static) ──────────────────────────────
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '1h' }));

// ─── Security & SEO Headers ──────────────────────────────────────────────────
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ─── API 回應不讓瀏覽器存 ─────────────────────────────────────────────────────
// 沒標示時，按「上一頁」或還原閒置分頁，瀏覽器會直接用存下來的舊 JSON、不問主機，改過的內容就一直看到舊的。
// 可以存的路由自己再覆蓋（例如 live-event）。
app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

// ─── Session Store (SQLite-backed, survives server restarts) ─────────────────
const SESSION_TTL = 24 * 60 * 60 * 1000; // 24 hours

// Prepared statements for session CRUD
const stmtGetSession = db.prepare('SELECT * FROM sessions WHERE token = ?');
const stmtInsertSession = db.prepare('INSERT INTO sessions (token, username, created_at) VALUES (?, ?, ?)');
const stmtDeleteSession = db.prepare('DELETE FROM sessions WHERE token = ?');
const stmtCleanExpired = db.prepare('DELETE FROM sessions WHERE created_at < ?');

// ─── Bookings (通話預約) ──────────────────────────────────────────────────────
db.exec(`CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slot_iso TEXT NOT NULL UNIQUE,
  name TEXT,
  email TEXT,
  topic TEXT,
  created_at TEXT
)`);
const stmtBookedSlots = db.prepare('SELECT slot_iso FROM bookings');
const stmtInsertBooking = db.prepare('INSERT INTO bookings (slot_iso, name, email, topic, created_at) VALUES (?, ?, ?, ?, ?)');

// Clean expired sessions on startup
stmtCleanExpired.run(Date.now() - SESSION_TTL);

// ─── Auth Middleware ──────────────────────────────────────────────────────────
function adminAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const header = req.headers['authorization'];
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  const session = token ? stmtGetSession.get(token) as any : null;
  if (!token || !session) {
    res.status(401).json({ error: '未授權，請重新登入。' });
    return;
  }
  if (Date.now() - session.created_at > SESSION_TTL) {
    stmtDeleteSession.run(token);
    res.status(401).json({ error: '登入已過期，請重新登入。' });
    return;
  }
  next();
}

// ─── Auth: Login ──────────────────────────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body ?? {};
  if (!username || !password) {
    res.status(400).json({ error: '請輸入帳號與密碼。' });
    return;
  }
  const user = db.prepare('SELECT * FROM admin_users WHERE username = ?').get(username) as any;
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: '帳號或密碼錯誤。' });
    return;
  }
  const token = crypto.randomUUID();
  stmtInsertSession.run(token, user.username, Date.now());
  res.json({ token, username: user.username });
});

// ─── Auth: Logout ─────────────────────────────────────────────────────────────
app.post('/api/auth/logout', (req, res) => {
  const header = req.headers['authorization'];
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) stmtDeleteSession.run(token);
  res.json({ success: true });
});

// ─── Admin: Account Settings ──────────────────────────────────────────────────
app.put('/api/admin/account', adminAuth, (req, res) => {
  const { username, currentPassword, newPassword } = req.body ?? {};
  if (!currentPassword) {
    res.status(400).json({ error: '請輸入目前密碼。' });
    return;
  }
  // Get current admin (there's only one)
  const user = db.prepare('SELECT * FROM admin_users LIMIT 1').get() as any;
  if (!user || !bcrypt.compareSync(currentPassword, user.password_hash)) {
    res.status(401).json({ error: '目前密碼不正確。' });
    return;
  }
  if (newPassword) {
    const hash = bcrypt.hashSync(newPassword, 10);
    db.prepare("UPDATE admin_users SET password_hash = ?, updated_at = datetime('now', '+8 hours') WHERE id = ?").run(hash, user.id);
  }
  if (username && username !== user.username) {
    db.prepare("UPDATE admin_users SET username = ?, updated_at = datetime('now', '+8 hours') WHERE id = ?").run(username, user.id);
  }
  res.json({ success: true });
});

// ─── Public: Subscribe ────────────────────────────────────────────────────────
app.post('/api/subscribe', (req, res) => {
  const { email, name, phone, source } = req.body ?? {};
  const trimmedName = String(name || '').trim();
  const rawEmail = String(email || '').trim();
  const trimmedPhone = String(phone || '').trim();
  // 稱呼必填
  if (!trimmedName) {
    res.status(400).json({ error: '請填寫你的稱呼。' });
    return;
  }
  // Email 必填
  if (!rawEmail) {
    res.status(400).json({ error: '請填寫你的 Email。' });
    return;
  }
  // Email 格式須正確
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    res.status(400).json({ error: '請輸入有效的 Email 地址。' });
    return;
  }
  const validSources = ['2026變現指南', '部落格訂閱'];
  const finalSource = validSources.includes(source) ? source : '2026變現指南';
  const normalizedEmail = rawEmail.toLowerCase();

  // 寫入 subscribers + Notion + 寄 PDF
  try {
    db.prepare('INSERT INTO subscribers (email, name, phone, source) VALUES (?, ?, ?, ?)')
      .run(normalizedEmail, trimmedName || null, trimmedPhone || null, finalSource);
    createNotionSubscriber({ email: normalizedEmail, name: trimmedName, phone: trimmedPhone, source: finalSource })
      .catch((err: Error) => console.error('[notion] 名單寫入失敗:', err.message));
    notifyDiscordLead({
      name: trimmedName,
      email: normalizedEmail,
      phone: trimmedPhone,
      source: finalSource === '部落格訂閱' ? '官網部落格訂閱' : '官網免費指南',
    }).catch((err: Error) => console.error('[discord]', err.message));
    const msg = finalSource === '部落格訂閱'
      ? '訂閱成功！有新文章時我們會寄信通知你。'
      : '🎉 訂閱成功！《2026 不露臉 AI 音樂頻道變現指南》PDF 將發送至您的信箱。';
    res.json({ success: true, message: msg });
    if (finalSource === '2026變現指南') {
      sendEbookEmail(normalizedEmail, trimmedName).catch((err: Error) =>
        console.error('[mailer] 寄送失敗:', err.message)
      );
    }
  } catch (e: any) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: '此 Email 已訂閱過了，感謝您的支持！' });
    } else {
      console.error('[subscribe]', e.message);
      res.status(500).json({ error: '伺服器錯誤，請稍後再試。' });
    }
  }
});

// ─── 通話預約 ────────────────────────────────────────────────────────────────
// 預約頁（獨立 HTML，由後端直接提供）
app.get('/booking', (_req, res) => {
  res.sendFile(path.join(__dirname, 'booking.html'));
});

// 可預約時段（依日期分組，已排除被約走與過早的時段）
app.get('/api/booking/slots', (_req, res) => {
  const booked = new Set<string>((stmtBookedSlots.all() as Array<{ slot_iso: string }>).map((r) => r.slot_iso));
  const slots = generateSlots(Date.now(), booked);
  const byDate = new Map<string, { date: string; label: string; weekday: string; slots: Array<{ iso: string; time: string }> }>();
  for (const s of slots) {
    if (!byDate.has(s.date)) {
      const [, mo, d] = s.date.split('-');
      byDate.set(s.date, { date: s.date, label: `${+mo}/${+d}`, weekday: s.weekday, slots: [] });
    }
    byDate.get(s.date)!.slots.push({ iso: s.iso, time: s.time });
  }
  res.json({ days: Array.from(byDate.values()) });
});

// 送出預約
app.post('/api/booking', async (req, res) => {
  const { name, email, slot, topic, intent } = req.body ?? {};
  const trimmedName = String(name || '').trim().slice(0, 80);
  const rawEmail = String(email || '').trim().toLowerCase();
  const slotISO = String(slot || '').trim();
  // 把需求分流標進主題（方便在 Notion/Discord/信中一眼看出客戶類型）
  const intentLabel = intent === 'ip' ? '虛擬歌手IP/品牌合作' : intent === 'course' ? '課程/顧問' : '';
  const trimmedTopic = ((intentLabel ? `[${intentLabel}] ` : '') + String(topic || '').trim()).slice(0, 1000);
  if (!trimmedName) { res.status(400).json({ error: '請填寫你的稱呼。' }); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) { res.status(400).json({ error: '請輸入有效的 Email。' }); return; }
  if (!isValidSlot(slotISO, Date.now())) { res.status(400).json({ error: '時段無效或已過期，請重新選擇。' }); return; }
  // 寫入（slot_iso UNIQUE 防止同一時段被重複預約）
  try {
    stmtInsertBooking.run(slotISO, trimmedName, rawEmail, trimmedTopic, new Date().toISOString());
  } catch (e: any) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: '這個時段剛被約走了，請重新選一個。' }); return;
    }
    console.error('[booking]', e.message);
    res.status(500).json({ error: '伺服器錯誤，請稍後再試。' }); return;
  }
  const label = slotLabel(slotISO);
  res.json({ success: true, slotLabel: label, message: `預約成功！${label}（台灣時間）線上見，確認信已寄到你的信箱。` });
  // 副作用：Notion + Discord + 寄日曆邀請信（皆 fire-and-forget，不阻塞回應）
  const ics = buildICS({ iso: slotISO, name: trimmedName, email: rawEmail, topic: trimmedTopic, nowMs: Date.now() });
  createNotionBooking({ name: trimmedName, email: rawEmail, slotISO, topic: trimmedTopic }).catch((e: Error) => console.error('[notion booking]', e.message));
  notifyDiscordBooking({ name: trimmedName, email: rawEmail, slotLabel: label, topic: trimmedTopic }).catch((e: Error) => console.error('[discord booking]', e.message));
  sendBookingEmails({ name: trimmedName, email: rawEmail, slotLabel: label, topic: trimmedTopic, icsContent: ics }).catch((e: Error) => console.error('[booking mail]', e.message));
});

// ─── 取消訂閱 ────────────────────────────────────────────────────────────────
function unsubToken(email: string): string {
  const secret = process.env.UNSUB_SECRET || crypto.createHash('sha256').update(process.env.SMTP_PASS || 'laoj-unsub-secret').digest('hex');
  return crypto.createHmac('sha256', secret).update(email.toLowerCase()).digest('hex').slice(0, 24);
}
export function unsubscribeUrl(email: string): string {
  const base = (process.env.APP_URL || 'https://www.oldjailab.com').replace(/\/$/, '');
  return `${base}/api/unsubscribe?e=${encodeURIComponent(email)}&t=${unsubToken(email)}`;
}
app.get('/api/unsubscribe', (req, res) => {
  const email = String(req.query.e || '').toLowerCase().trim();
  const token = String(req.query.t || '');
  const page = (title: string, msg: string) => `<!DOCTYPE html><html lang="zh-TW"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:'PingFang TC','Microsoft JhengHei',sans-serif;background:#f0f4f8;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0"><div style="background:#fff;border-radius:16px;padding:40px;max-width:440px;text-align:center;box-shadow:0 4px 40px rgba(0,0,0,.08)"><h1 style="font-size:22px;color:#1a1a1a;margin:0 0 12px">${title}</h1><p style="color:#6b7280;line-height:1.8;margin:0 0 22px">${msg}</p><a href="https://www.oldjailab.com" style="color:#6D28D9;font-weight:700;text-decoration:none">回到老 J AI 實驗室 &rarr;</a></div></body></html>`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!email || token !== unsubToken(email)) {
    res.status(400).send(page('連結無效', '此取消訂閱連結無效或已失效。'));
    return;
  }
  try {
    db.prepare('DELETE FROM subscribers WHERE email = ?').run(email);
    markNotionUnsubscribed(email).catch(() => {});
    console.log(`[unsubscribe] ${email}`);
    res.send(page('已取消訂閱 ✓', `<strong>${email}</strong> 已成功取消訂閱，之後不會再收到我們的信件。`));
  } catch {
    res.status(500).send(page('系統錯誤', '取消訂閱時發生錯誤，請稍後再試。'));
  }
});

// ─── Notify Subscribers on New Post ──────────────────────────────────────────
async function notifySubscribers(post: { title: string; slug: string; excerpt: string; cover_image: string; category: string; author: string }) {
  const subscribers = db.prepare('SELECT id, email FROM subscribers').all() as { id: number; email: string }[];
  if (subscribers.length === 0) return;
  const appUrl = process.env.APP_URL || 'https://www.oldjailab.com';
  const postUrl = `${appUrl}/blog/${encodeURIComponent(post.slug)}`;
  console.log(`[notify] 推播新文章「${post.title}」給 ${subscribers.length} 位訂閱者…`);
  let ok = 0, fail = 0;
  for (const sub of subscribers) {
    try {
      await sendNewPostNotification(sub.email, {
        title: post.title,
        excerpt: post.excerpt,
        coverImage: post.cover_image,
        postUrl,
        category: post.category,
        author: post.author || '老J',
      });
      ok++;
    } catch (err: any) {
      fail++;
      console.error(`[notify] 寄送失敗 訂閱者 #${sub.id} ${sub.email}:`, err.message);
    }
    await sleep(MAIL_GAP_MS);
  }
  console.log(`[notify] 「${post.title}」寄送完成：成功 ${ok}、失敗 ${fail}`);
}

// ─── Rate Limiter (in-memory) ─────────────────────────────────────────────
const inquiryRateMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX = 3;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = inquiryRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    inquiryRateMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count++;
  return true;
}

// ─── Public: Submit Inquiry ──────────────────────────────────────────────
app.post('/api/inquiries', (req, res) => {
  const { name, email, company, service_type, budget, message } = req.body ?? {};

  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    res.status(400).json({ error: '請填寫姓名、Email 與諮詢內容。' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: '請輸入有效的 Email 地址。' });
    return;
  }

  const ip = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: '提交次數過於頻繁，請 15 分鐘後再試。' });
    return;
  }

  try {
    const result = db.prepare(
      `INSERT INTO inquiries (name, email, company, service_type, budget, message)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(name.trim(), email.trim().toLowerCase(), company?.trim() || '', service_type || '其他', budget || '', message.trim());

    const inquiryId = result.lastInsertRowid;
    const inquiry = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(inquiryId) as any;

    res.json({ success: true, message: '諮詢已送出，我們會盡快回覆！' });

    // Fire-and-forget: confirmation email, admin notification, Notion sync
    sendInquiryConfirmation(email.trim().toLowerCase(), name.trim()).catch((err: Error) =>
      console.error('[mailer] 確認信寄送失敗:', err.message)
    );
    sendAdminNotification({ name: name.trim(), email: email.trim().toLowerCase(), company: company?.trim() || '', service_type: service_type || '其他', budget: budget || '', message: message.trim() }).catch((err: Error) =>
      console.error('[mailer] 管理員通知失敗:', err.message)
    );
    createNotionInquiry({ name: name.trim(), email: email.trim().toLowerCase(), company: company?.trim() || '', service_type: service_type || '其他', budget: budget || '', message: message.trim(), created_at: inquiry?.created_at || new Date().toISOString() }).then((pageId) => {
      if (pageId) {
        db.prepare('UPDATE inquiries SET notion_page_id = ? WHERE id = ?').run(pageId, inquiryId);
      }
    }).catch((err: Error) =>
      console.error('[notion] Notion 寫入失敗:', err.message)
    );
  } catch (e: any) {
    console.error('[inquiries] 提交失敗:', e.message);
    res.status(500).json({ error: '伺服器錯誤，請稍後再試。' });
  }
});

// ─── Admin: Inquiries CRUD ──────────────────────────────────────────────
app.get('/api/admin/inquiries', adminAuth, (_req, res) => {
  const data = db.prepare('SELECT * FROM inquiries ORDER BY created_at DESC').all();
  res.json(data);
});

app.put('/api/admin/inquiries/:id', adminAuth, (req, res) => {
  const { status } = req.body ?? {};
  if (!status || !['new', 'contacted', 'closed'].includes(status)) {
    res.status(400).json({ error: '無效的狀態值。' });
    return;
  }
  db.prepare("UPDATE inquiries SET status = ?, updated_at = datetime('now', '+8 hours') WHERE id = ?").run(status, req.params.id);
  const inquiry = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(req.params.id) as any;

  // 同步狀態到 Notion（fire-and-forget）
  if (inquiry?.notion_page_id) {
    updateNotionStatus(inquiry.notion_page_id, status).catch((err: Error) =>
      console.error('[notion] 狀態同步失敗:', err.message)
    );
  }

  res.json({ ...inquiry, notion_synced: !!inquiry?.notion_page_id });
});

// 手動同步單筆諮詢到 Notion
app.post('/api/admin/inquiries/:id/sync-notion', adminAuth, async (req, res) => {
  const inquiry = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(req.params.id) as any;
  if (!inquiry) { res.status(404).json({ error: '找不到此諮詢' }); return; }
  if (inquiry.notion_page_id) { res.json({ notion_page_id: inquiry.notion_page_id, message: '已同步' }); return; }
  if (!isNotionEnabled()) { res.status(400).json({ error: 'Notion 整合未啟用，請設定 NOTION_TOKEN' }); return; }

  try {
    const pageId = await createNotionInquiry({
      name: inquiry.name,
      email: inquiry.email,
      company: inquiry.company,
      service_type: inquiry.service_type,
      budget: inquiry.budget,
      message: inquiry.message,
      created_at: inquiry.created_at,
    });
    if (pageId) {
      db.prepare('UPDATE inquiries SET notion_page_id = ? WHERE id = ?').run(pageId, inquiry.id);
      res.json({ notion_page_id: pageId, message: '同步成功' });
    } else {
      res.status(500).json({ error: 'Notion 寫入失敗' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/inquiries/:id', adminAuth, (req, res) => {
  db.prepare('DELETE FROM inquiries WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── Public: Tools List ───────────────────────────────────────────────────────
app.get('/api/tools', (_req, res) => {
  const data = db.prepare('SELECT * FROM tools WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all();
  res.json(data);
});

// ─── Public: Site Content ─────────────────────────────────────────────────────
app.get('/api/content/:page', (req, res) => {
  const rows = db.prepare('SELECT section, content FROM site_content WHERE page = ?').all(req.params.page) as any[];
  const result: Record<string, any> = {};
  for (const row of rows) {
    try { result[row.section] = JSON.parse(row.content); } catch { /* skip */ }
  }
  res.json(result);
});

// ─── Public: 目前這檔活動（給自家其他站放同一檔活動：鈴聲工具的活動卡、賓果工具頁尾的報名區）──────────
// 內容與首頁活動 Banner 是同一份（後台「首頁管理 → 活動 Banner」，沒存過就用預設值），改一處各站一起變。
// 允許跨網域讀取：回傳的只有本來就公開在首頁的宣傳文案。
app.get('/api/public/live-event', (_req, res) => {
  let saved: Record<string, any> = {};
  try {
    const row = db.prepare("SELECT content FROM site_content WHERE page = 'home' AND section = 'eventBanner'").get() as { content: string } | undefined;
    const parsed = row ? JSON.parse(row.content) : null;
    if (parsed && typeof parsed === 'object') saved = parsed;
  } catch { /* 讀不到就用預設內容 */ }
  const banner = {
    ...HOME_DEFAULTS.eventBanner, ...saved,
    items: saved.items || HOME_DEFAULTS.eventBanner.items,
    tiers: saved.tiers || HOME_DEFAULTS.eventBanner.tiers,
  };
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json(toPublicLiveEvent(banner, SITE_URL));
});

// ─── Analytics ────────────────────────────────────────────────────────────────
app.post('/api/analytics/pageview', (req, res) => {
  const { page } = req.body ?? {};
  db.prepare('INSERT INTO page_views (page) VALUES (?)').run(page || '/');
  res.json({ ok: true });
});

app.post('/api/analytics/click', (req, res) => {
  const { url, title } = req.body ?? {};
  db.prepare('INSERT INTO tool_clicks (tool_url, tool_title) VALUES (?, ?)').run(url, title);
  res.json({ ok: true });
});

// ─── Admin: Stats ─────────────────────────────────────────────────────────────
app.get('/api/admin/stats', adminAuth, (_req, res) => {
  const subscribers = (db.prepare('SELECT COUNT(*) as count FROM subscribers').get() as any).count;
  const tools = (db.prepare('SELECT COUNT(*) as count FROM tools WHERE is_active = 1').get() as any).count;
  const pageViews = (db.prepare('SELECT COUNT(*) as count FROM page_views').get() as any).count;
  const clicks = (db.prepare('SELECT COUNT(*) as count FROM tool_clicks').get() as any).count;

  const recentViews = db.prepare(
    `SELECT page, COUNT(*) as count FROM page_views
     WHERE viewed_at >= datetime('now', '-7 days')
     GROUP BY page ORDER BY count DESC`
  ).all();

  const topTools = db.prepare(
    `SELECT tool_title, COUNT(*) as count FROM tool_clicks
     GROUP BY tool_title ORDER BY count DESC LIMIT 5`
  ).all();

  const dailyViews = db.prepare(
    `SELECT DATE(viewed_at) as date, COUNT(*) as count FROM page_views
     WHERE viewed_at >= datetime('now', '-14 days')
     GROUP BY DATE(viewed_at) ORDER BY date ASC`
  ).all();

  res.json({ subscribers, tools, pageViews, clicks, recentViews, topTools, dailyViews });
});

// ─── Admin: Subscribers ───────────────────────────────────────────────────────
app.get('/api/admin/subscribers', adminAuth, (_req, res) => {
  const data = db.prepare('SELECT * FROM subscribers ORDER BY created_at DESC').all();
  res.json(data);
});

app.delete('/api/admin/subscribers/:id', adminAuth, (req, res) => {
  db.prepare('DELETE FROM subscribers WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── Admin: Tools CRUD ────────────────────────────────────────────────────────
app.get('/api/admin/tools', adminAuth, (_req, res) => {
  const data = db.prepare('SELECT * FROM tools ORDER BY sort_order ASC, id ASC').all();
  res.json(data);
});

app.post('/api/admin/tools', adminAuth, (req, res) => {
  const { title, description, url, icon_name, category, sort_order } = req.body ?? {};
  if (!title) { res.status(400).json({ error: '工具名稱為必填' }); return; }
  const result = db.prepare(
    `INSERT INTO tools (title, description, url, icon_name, category, sort_order) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(title, description, url, icon_name || 'Wrench', category || '其他', sort_order || 99);
  const tool = db.prepare('SELECT * FROM tools WHERE id = ?').get(result.lastInsertRowid);
  res.json(tool);
});

app.put('/api/admin/tools/:id', adminAuth, (req, res) => {
  const { title, description, url, icon_name, category, is_active, sort_order } = req.body ?? {};
  db.prepare(
    `UPDATE tools SET title=?, description=?, url=?, icon_name=?, category=?, is_active=?, sort_order=?,
     updated_at=datetime('now', '+8 hours') WHERE id=?`
  ).run(title, description, url, icon_name, category, is_active ? 1 : 0, sort_order, req.params.id);
  const tool = db.prepare('SELECT * FROM tools WHERE id = ?').get(req.params.id);
  res.json(tool);
});

app.delete('/api/admin/tools/:id', adminAuth, (req, res) => {
  db.prepare('DELETE FROM tools WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── Admin: Site Content ──────────────────────────────────────────────────────
app.put('/api/admin/content/:page/:section', adminAuth, (req, res) => {
  const { page, section } = req.params;
  const { content } = req.body ?? {};
  if (!content) { res.status(400).json({ error: '內容不可為空。' }); return; }
  db.prepare(
    `INSERT INTO site_content (page, section, content, updated_at)
     VALUES (?, ?, ?, datetime('now', '+8 hours'))
     ON CONFLICT(page, section) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at`
  ).run(page, section, JSON.stringify(content));
  res.json({ success: true, content });
});

// ─── Admin: Upload Profile Image ─────────────────────────────────────────
app.post('/api/admin/upload/profile-image', adminAuth, (req, res) => {
  profileUpload.single('image')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: '圖片大小不可超過 5MB。' });
      } else {
        res.status(400).json({ error: `上傳錯誤: ${err.message}` });
      }
      return;
    }
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: '請選擇一張圖片。' });
      return;
    }

    // Remove old profile-image files (keep only the new one)
    try {
      const files = fs.readdirSync(UPLOADS_DIR);
      for (const f of files) {
        if (f.startsWith('profile-image-') && f !== req.file.filename) {
          fs.unlinkSync(path.join(UPLOADS_DIR, f));
        }
      }
    } catch { /* ignore cleanup errors */ }

    const imageUrl = `/uploads/${req.file.filename}`;

    // Update intro content with profileImage field
    const existing = db.prepare("SELECT content FROM site_content WHERE page = 'about' AND section = 'intro'").get() as any;
    let introData: any = {};
    if (existing) {
      try { introData = JSON.parse(existing.content); } catch { /* empty */ }
    }
    introData.profileImage = imageUrl;

    db.prepare(
      `INSERT INTO site_content (page, section, content, updated_at)
       VALUES ('about', 'intro', ?, datetime('now', '+8 hours'))
       ON CONFLICT(page, section) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at`
    ).run(JSON.stringify(introData));

    res.json({ success: true, imageUrl, intro: introData });
  });
});

// ─── Multer config for blog cover image ──────────────────────────────────────
const blogUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `blog-cover-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /\.(jpg|jpeg|png|webp|gif)$/i;
    if (allowed.test(path.extname(file.originalname))) cb(null, true);
    else cb(new Error('只支援 jpg, png, webp, gif 圖片格式'));
  },
});

// ─── Public: Blog Posts ──────────────────────────────────────────────────────
app.get('/api/blog', (_req, res) => {
  const posts = db.prepare(
    `SELECT id, slug, title, excerpt, cover_image, category, tags, author, view_count, created_at, published_at
     FROM blog_posts WHERE status = 'published'
     ORDER BY published_at DESC`
  ).all();
  res.json(posts);
});

app.get('/api/blog/:slug', (req, res) => {
  const stmtPost = db.prepare(`SELECT * FROM blog_posts WHERE slug = ? AND status = 'published'`);
  let post = stmtPost.get(req.params.slug) as any;
  // 舊 slug（已改名）→ 以轉址表找到新文章
  if (!post) {
    const newSlug = resolveSlugRedirect(db, req.params.slug);
    if (newSlug) post = stmtPost.get(newSlug) as any;
  }
  if (!post) { res.status(404).json({ error: '找不到此文章。' }); return; }
  // Increment view count
  db.prepare('UPDATE blog_posts SET view_count = view_count + 1 WHERE id = ?').run(post.id);
  post.view_count += 1;
  res.json(post);
});

// ─── Admin: Blog CRUD ────────────────────────────────────────────────────────
app.get('/api/admin/blog', adminAuth, (_req, res) => {
  const posts = db.prepare('SELECT * FROM blog_posts ORDER BY created_at DESC').all();
  res.json(posts);
});

app.get('/api/admin/blog/:id', adminAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id);
  if (!post) { res.status(404).json({ error: '找不到此文章。' }); return; }
  res.json(post);
});

app.post('/api/admin/blog', adminAuth, (req, res) => {
  const { title, slug, excerpt, content, cover_image, category, tags, status, author, notify } = req.body ?? {};
  if (!title) { res.status(400).json({ error: '文章標題為必填' }); return; }
  // slug \u4e00\u5f8b ASCII\uff08\u4e2d\u6587\u7db2\u5740\u5206\u4eab\u6642\u6703\u8b8a\u6210\u767e\u5206\u6bd4\u7de8\u78bc\u4e82\u78bc\uff0c\u4e5f\u4e0d\u5229 SEO\uff09
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const finalSlug = slugifyAscii(slug || '') || slugifyAscii(title) || `post-${datePart}-${crypto.randomBytes(2).toString('hex')}`;

  try {
    const publishedAt = status === 'published' ? new Date().toISOString() : null;
    const result = db.prepare(
      `INSERT INTO blog_posts (title, slug, excerpt, content, cover_image, category, tags, status, author, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(title, finalSlug, excerpt || '', content || '', cover_image || '', category || '一般',
      JSON.stringify(tags || []), status || 'draft', author || '老J', publishedAt);
    const post = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(result.lastInsertRowid) as any;
    res.json(post);
    // 新文章直接發布時，通知所有訂閱者（body.notify === false 時不寄）
    if (status === 'published' && post) {
      if (notify === false) console.log(`[notify] 「${post.title}」發布時選擇不寄信`);
      else enqueueMailJob('notify', () => notifySubscribers(post));
    }
  } catch (e: any) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: '此文章網址代稱已存在，請使用其他代稱。' });
    } else {
      res.status(500).json({ error: '伺服器錯誤，請稍後再試。' });
    }
  }
});

app.put('/api/admin/blog/:id', adminAuth, (req, res) => {
  const { title, slug, excerpt, content, cover_image, category, tags, status, author, notify } = req.body ?? {};
  const existing = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id) as any;
  if (!existing) { res.status(404).json({ error: '找不到此文章。' }); return; }
  // slug 一律 ASCII；留空則沿用原 slug
  const cleanSlug = slugifyAscii(slug || '') || existing.slug;

  // Set published_at when first published
  let publishedAt = existing.published_at;
  const isFirstPublish = status === 'published' && !existing.published_at;
  if (isFirstPublish) {
    publishedAt = new Date().toISOString();
  }

  try {
    db.prepare(
      `UPDATE blog_posts SET title=?, slug=?, excerpt=?, content=?, cover_image=?, category=?, tags=?,
       status=?, author=?, published_at=?, updated_at=datetime('now', '+8 hours') WHERE id=?`
    ).run(title, cleanSlug, excerpt, content, cover_image, category, JSON.stringify(tags || []),
      status, author, publishedAt, req.params.id);
    // slug 改名時記錄 301 轉址，舊連結不失效
    if (cleanSlug !== existing.slug) recordSlugChange(db, existing.slug, cleanSlug);
    const post = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id) as any;
    res.json(post);
    // 草稿 → 發布 時通知所有訂閱者（body.notify === false 時不寄）
    if (isFirstPublish && post) {
      if (notify === false) console.log(`[notify] 「${post.title}」發布時選擇不寄信`);
      else enqueueMailJob('notify', () => notifySubscribers(post));
    }
  } catch (e: any) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: '此文章網址代稱已存在。' });
    } else {
      res.status(500).json({ error: '伺服器錯誤。' });
    }
  }
});

app.delete('/api/admin/blog/:id', adminAuth, (req, res) => {
  db.prepare('DELETE FROM blog_posts WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── 彙整信：多篇文章合成一封寄給訂閱者 ──────────────────────────────────────
// mode: preview＝只回傳內容（草稿也能預覽）；test＝只寄給 testTo；send＝寄給全部訂閱者（文章須都已發布）
let digestRunning = false;
app.post('/api/admin/blog/digest', adminAuth, async (req, res) => {
  const { ids, subject, intro, mode, testTo } = req.body ?? {};
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 12) {
    res.status(400).json({ error: '請提供 1–12 篇文章的 id。' }); return;
  }
  const stmtPostById = db.prepare('SELECT * FROM blog_posts WHERE id = ?');
  const posts = ids.map((id: unknown) => stmtPostById.get(Number(id)) as any);
  if (posts.some(p => !p)) { res.status(404).json({ error: '有文章 id 找不到。' }); return; }
  const appUrl = (process.env.APP_URL || 'https://www.oldjailab.com').replace(/\/$/, '');
  const items: DigestItem[] = posts.map(p => ({
    title: p.title,
    excerpt: p.excerpt || '',
    coverImage: p.cover_image || '',
    category: p.category || '',
    postUrl: `${appUrl}/blog/${encodeURIComponent(p.slug)}`,
  }));
  const subj = String(subject || '').trim() || `📬 新文章 ${items.length} 篇 — 老 J AI 實驗室`;
  const introText = String(intro || '');
  const subscribers = db.prepare('SELECT id, email FROM subscribers').all() as { id: number; email: string }[];

  if (mode === 'preview') {
    res.json({
      subject: subj,
      html: digestHtml(items, introText, 'preview@example.com'),
      recipients: subscribers.length,
      unpublished: posts.filter(p => p.status !== 'published').map(p => p.id),
    });
    return;
  }
  if (posts.some(p => p.status !== 'published')) {
    res.status(400).json({ error: '還有文章沒發布，先發布再寄彙整信。' }); return;
  }
  if (mode === 'test') {
    const to = String(testTo || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { res.status(400).json({ error: '請提供測試收件信箱 testTo。' }); return; }
    try {
      await sendDigestEmail(to, subj, items, introText);
      res.json({ success: true, sentTo: to });
    } catch (e: any) {
      res.status(500).json({ error: `測試信寄送失敗：${e.message}` });
    }
    return;
  }
  if (mode !== 'send') { res.status(400).json({ error: 'mode 只能是 preview、test 或 send。' }); return; }
  if (digestRunning) { res.status(409).json({ error: '彙整信正在寄送中，請等寄完。' }); return; }
  digestRunning = true;
  res.json({ queued: subscribers.length, subject: subj });
  enqueueMailJob('digest', async () => {
    console.log(`[digest] 彙整信「${subj}」寄給 ${subscribers.length} 位訂閱者…`);
    let ok = 0, fail = 0;
    for (const sub of subscribers) {
      try {
        await sendDigestEmail(sub.email, subj, items, introText);
        ok++;
      } catch (err: any) {
        fail++;
        console.error(`[digest] 寄送失敗 訂閱者 #${sub.id} ${sub.email}:`, err.message);
      }
      await sleep(MAIL_GAP_MS);
    }
    console.log(`[digest] 寄送完成：成功 ${ok}、失敗 ${fail}`);
  }).finally(() => { digestRunning = false; });
});

// ─── 會員信件（審核後才寄）與 Notion 連動 ────────────────────────────────────
registerNewsletterRoutes(app, adminAuth);
registerNotionAdminRoutes(app, adminAuth, UPLOADS_DIR);

// ─── 後台總覽：GA4 Data API（服務帳戶唯讀）＋官網經營數據 ────────────────────
registerGa4Routes(app, adminAuth);

// Blog cover image upload
app.post('/api/admin/upload/blog-cover', adminAuth, (req, res) => {
  blogUpload.single('image')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? '圖片不可超過 5MB。' : `上傳錯誤: ${err.message}` });
      return;
    }
    if (err) { res.status(400).json({ error: err.message }); return; }
    if (!req.file) { res.status(400).json({ error: '請選擇一張圖片。' }); return; }
    res.json({ success: true, imageUrl: `/uploads/${req.file.filename}` });
  });
});

// Blog inline image upload
const blogImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `blog-img-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /\.(jpg|jpeg|png|webp|gif)$/i;
    if (allowed.test(path.extname(file.originalname))) cb(null, true);
    else cb(new Error('只支援 jpg, png, webp, gif 圖片格式'));
  },
});

app.post('/api/admin/upload/blog-image', adminAuth, (req, res) => {
  blogImageUpload.single('image')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? '圖片不可超過 5MB。' : `上傳錯誤: ${err.message}` });
      return;
    }
    if (err) { res.status(400).json({ error: err.message }); return; }
    if (!req.file) { res.status(400).json({ error: '請選擇一張圖片。' }); return; }
    res.json({ success: true, url: `/uploads/${req.file.filename}` });
  });
});

// Blog inline video upload
const blogVideoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.mp4';
      cb(null, `blog-vid-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: (_req, file, cb) => {
    const allowed = /\.(mp4|webm|ogg|mov)$/i;
    if (allowed.test(path.extname(file.originalname))) cb(null, true);
    else cb(new Error('只支援 mp4, webm, ogg, mov 影片格式'));
  },
});

app.post('/api/admin/upload/blog-video', adminAuth, (req, res) => {
  blogVideoUpload.single('video')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? '影片不可超過 100MB。' : `上傳錯誤: ${err.message}` });
      return;
    }
    if (err) { res.status(400).json({ error: err.message }); return; }
    if (!req.file) { res.status(400).json({ error: '請選擇一個影片檔案。' }); return; }
    res.json({ success: true, url: `/uploads/${req.file.filename}` });
  });
});

// ─── Production: Serve Vite build output ─────────────────────────────────────
if (fs.existsSync(DIST_DIR)) {
  // Static assets (JS, CSS, images) with long cache
  app.use('/assets', express.static(path.join(DIST_DIR, 'assets'), {
    maxAge: '1y',
    immutable: true,
  }));

  // All other static files from dist (favicon, manifest, etc.)
  app.use(express.static(DIST_DIR, {
    maxAge: '1h',
    index: false, // Don't auto-serve index.html — we handle SPA below
  }));
}

// ─── SEO Static Files (fallback to public/ for dev, dist/ for prod) ──────────
const publicDir = path.resolve(__dirname, '..', 'public');
const seoDir = fs.existsSync(DIST_DIR) ? DIST_DIR : publicDir;

app.get('/robots.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(seoDir, 'robots.txt'));
});

app.get('/ads.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(seoDir, 'ads.txt'));
});

// ─── Ebook Banner (iframe embed for external tools) ─────────────────────────
app.get('/ebook-banner', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('X-Frame-Options', 'ALLOWALL');
  res.setHeader('Content-Security-Policy', "frame-ancestors *");
  res.send(`<!DOCTYPE html>
<html lang="zh-TW">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>AI 歌手經紀人品牌課 Coming Soon</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;}
  html,body{background:transparent;font-family:'Helvetica Neue',Arial,'PingFang TC','Microsoft JhengHei',sans-serif;}
  a{text-decoration:none;color:inherit;}
  .banner{display:block;margin:0;border-radius:16px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.25);transition:all .3s cubic-bezier(.16,1,.3,1);}
  .banner:hover{transform:translateY(-4px);box-shadow:0 20px 50px rgba(0,0,0,.35);}
  .wrap{position:relative;background:linear-gradient(120deg,#0B0624 0%,#2A1466 100%);padding:24px 28px;}
  .accent{position:absolute;top:0;left:0;right:0;height:4px;background:linear-gradient(90deg,#ca8a04,#facc15,#ca8a04);}
  .row{display:flex;align-items:center;gap:24px;}
  .content{flex:1;min-width:0;}
  .badge{display:inline-block;font-size:11px;font-weight:700;letter-spacing:1px;color:#facc15;background:rgba(250,204,21,.1);border:1px solid rgba(250,204,21,.3);border-radius:100px;padding:4px 12px;margin-bottom:12px;}
  h3{font-size:22px;font-weight:900;color:#ffffff;line-height:1.25;margin-bottom:4px;}
  h3 .gold{color:#facc15;}
  .sub{font-size:13px;color:#9ca3af;margin-bottom:14px;}
  .tags{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;}
  .tag{font-size:11px;font-weight:600;color:#fde68a;border:1px solid rgba(250,204,21,.4);border-radius:100px;padding:4px 12px;}
  .cta{display:inline-flex;align-items:center;gap:8px;background:linear-gradient(135deg,#eab308,#facc15);color:#111827;font-weight:700;font-size:13px;padding:10px 22px;border-radius:100px;box-shadow:0 4px 12px rgba(234,179,8,.3);animation:pulse 2s ease-in-out infinite;}
  .cta svg{width:14px;height:14px;}
  @keyframes pulse{0%,100%{opacity:1;}50%{opacity:.85;}}
  .visual{width:170px;height:120px;position:relative;flex-shrink:0;display:flex;align-items:center;justify-content:center;}
  .play{width:72px;height:72px;border-radius:18px;background:linear-gradient(135deg,#eab308,#ca8a04);display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(234,179,8,.4);}
  .play svg{width:32px;height:32px;color:#ffffff;margin-left:4px;}
  .spark{position:absolute;border-radius:50%;background:#fde047;animation:twinkle 2s ease-in-out infinite;}
  .s1{top:8px;right:28px;width:8px;height:8px;}
  .s2{bottom:16px;left:12px;width:6px;height:6px;animation-delay:.3s;}
  .s3{top:20px;left:34px;width:4px;height:4px;animation-delay:.7s;}
  @keyframes twinkle{0%,100%{opacity:1;transform:scale(1);}50%{opacity:.5;transform:scale(.8);}}
  .arrow{position:absolute;top:-4px;right:-8px;width:48px;height:48px;color:#34d399;opacity:.7;}
  .footer{margin-top:14px;padding-top:14px;border-top:1px solid rgba(55,65,81,.6);font-size:11px;color:#6b7280;}
  .footer .author{color:#9ca3af;font-weight:600;}
  .footer .dot{color:#4b5563;margin:0 8px;}
  @media(max-width:640px){
    .wrap{padding:20px 18px;}
    .row{flex-direction:column;align-items:center;text-align:center;gap:16px;}
    .content{text-align:center;}
    .tags{justify-content:center;}
    h3{font-size:19px;}
    .visual{width:140px;height:100px;}
    .play{width:60px;height:60px;}
    .play svg{width:28px;height:28px;}
  }
</style>
</head>
<body>
<a class="banner" href="https://ebook.oldjailab.com/?utm_source=oldjailab&utm_medium=embed_banner" target="_blank" rel="noopener noreferrer">
  <div class="wrap">
    <div class="accent"></div>
    <div class="row">
      <div class="content">
        <span class="badge">COMING SOON</span>
        <h3>AI 歌手經紀人<span class="gold">品牌課</span></h3>
        <p class="sub">用 AI 做歌、做 MV，讓旗下的虛擬歌手在 YouTube 幫你賺錢</p>
        <div class="tags">
          <span class="tag">自學版電子書 NT$890</span>
          <span class="tag">現在就能買</span>
        </div>
        <span class="cta">
          看課程預告與電子書
          <svg fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
        </span>
      </div>
      <div class="visual">
        <div class="play"><svg fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div>
        <div class="spark s1"></div>
        <div class="spark s2"></div>
        <div class="spark s3"></div>
        <svg class="arrow" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2 20 L10 10 L14 14 L22 4 M16 4 L22 4 L22 10"/></svg>
      </div>
    </div>
    <div class="footer">
      Written by <span class="author">老 J AI 實驗室</span><span class="dot">|</span>@chillnightAImusic
    </div>
  </div>
</a>
</body>
</html>`);
});

app.get('/sitemap.xml', (_req, res) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  const today = new Date().toISOString().split('T')[0];
  const staticPages = [
    { loc: '/', changefreq: 'weekly', priority: '1.0' },
    { loc: '/works', changefreq: 'weekly', priority: '0.9' },
    { loc: '/tools', changefreq: 'weekly', priority: '0.9' },
    { loc: '/blog', changefreq: 'daily', priority: '0.9' },
    { loc: '/about', changefreq: 'monthly', priority: '0.8' },
    { loc: '/contact', changefreq: 'monthly', priority: '0.8' },
    { loc: '/privacy', changefreq: 'yearly', priority: '0.3' },
  ];
  let urls = staticPages.map(p =>
    `  <url><loc>https://www.oldjailab.com${p.loc}</loc><lastmod>${today}</lastmod><changefreq>${p.changefreq}</changefreq><priority>${p.priority}</priority></url>`
  ).join('\n');
  try {
    const posts = db.prepare("SELECT slug, updated_at FROM blog_posts WHERE status = 'published' ORDER BY published_at DESC").all() as { slug: string; updated_at: string }[];
    for (const post of posts) {
      const lastmod = post.updated_at ? post.updated_at.split(' ')[0] : today;
      // sitemap 規範要求 URL 需 RFC-3986 編碼（中文等非 ASCII 不可直出）
      urls += `\n  <url><loc>https://www.oldjailab.com/blog/${encodeURIComponent(post.slug)}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`;
    }
  } catch { /* ignore if blog table issue */ }
  res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
});

// Dynamic llms.txt — includes latest blog posts and tools from DB
function generateLlmsTxt(): string {
  let tools: { title: string; url: string; description: string; category: string }[] = [];
  let posts: { title: string; slug: string; excerpt: string; published_at: string }[] = [];
  try {
    tools = db.prepare("SELECT title, url, description, category FROM tools WHERE status = 'published' ORDER BY sort_order ASC").all() as any[];
  } catch { /* ignore */ }
  try {
    posts = db.prepare("SELECT title, slug, excerpt, published_at FROM blog_posts WHERE status = 'published' ORDER BY published_at DESC LIMIT 20").all() as any[];
  } catch { /* ignore */ }

  const toolLines = tools.map((t, i) => `${i + 1}. **${t.title}** — ${t.description}（${t.category}）`).join('\n');
  const postLines = posts.map(p => `- [${p.title}](https://www.oldjailab.com/blog/${encodeURIComponent(p.slug)}) — ${p.excerpt?.slice(0, 80) || ''}`).join('\n');

  return `# 老J AI 實驗室 (Old J AI Lab)

> 專為「一人公司」設計的 AI 變現實戰指南。結合精實創業與 PLG 思維，將 AI 從生產力工具轉化為具備 PMF 的可規模化業務。

## 關於老J AI 實驗室

老J AI 實驗室由擁有 12 年以上零售業高階管理經驗的「老J」創立。從百億級連鎖品牌操盤到 AI 自動化一人公司，老J 以親身實戰驗證的方法論，幫助創業者和一人公司用 AI 打造高效率的自動化獲利系統。

### 核心理念
- **問題導向**：拒絕虛榮功能，只解決客戶的「剛需」
- **具體可執行**：所有建議必須包含行動步驟與 AI 協作工具
- **0到1的速度感**：優先 MVP 路徑，快速迭代獲取市場反饋

### 三步驟方法論
1. **找到剛需痛點**：用精實創業思維，驗證市場需求
2. **搭建 AI 自動化工作流**：讓 AI 擔任虛擬團隊，降低人力成本
3. **快速迭代、放大獲利**：透過數據反饋持續優化，規模化成功工作流

## 提供的 AI 工具（共 ${tools.length} 個）

${toolLines || '（暫無工具）'}

## 最新文章（共 ${posts.length} 篇）

${postLines || '（暫無文章）'}

## 創辦人經歷

- **2011–2018**：連鎖零售集團，從門市主管晉升至區域總監，操盤 150+ 門市
- **2018–2022**：主導集團電商業務從零打造，整合 O2O 策略
- **2022–2024**：投入 GPT、Claude 等大型語言模型商業應用開發
- **2024–至今**：創立老J AI 實驗室，聚焦一人公司 AI 化與 PLG 商業化路徑

## 合作諮詢服務

老J 提供以下專業諮詢服務，可透過網站表單預約免費諮詢：
- AI 工作流自動化
- 品牌數位轉型策略
- 電商策略規劃
- 一人公司 AI 化
- PLG 商業化路徑設計

合作洽談頁面：https://www.oldjailab.com/contact

## 頁面索引
- 首頁：https://www.oldjailab.com/
- AI 工具箱：https://www.oldjailab.com/tools
- 部落格：https://www.oldjailab.com/blog
- 關於老J：https://www.oldjailab.com/about
- 合作洽談：https://www.oldjailab.com/contact

## 聯繫方式
- 網站：https://www.oldjailab.com
- Email：jshao0420@gmail.com
`;
}

app.get('/llms.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(generateLlmsTxt());
});

app.get('/llms-full.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(path.join(seoDir, 'llms-full.txt'));
});

// .well-known routes for AI crawler discovery (standard convention)
app.get('/.well-known/llms.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(generateLlmsTxt());
});

app.get('/.well-known/llms-full.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(path.join(seoDir, 'llms-full.txt'));
});

app.get('/favicon.svg', (_req, res) => {
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=604800');
  res.sendFile(path.join(seoDir, 'favicon.svg'));
});

// ─── Dynamic Rendering for SEO (inject route-specific content) ───────────────
const SITE_URL = 'https://www.oldjailab.com';

interface RouteSeo {
  title: string;
  description: string;
  path: string;
  content: string; // visible text for search engines
}

function getStaticRouteSeo(pathname: string): RouteSeo | null {
  const routes: Record<string, RouteSeo> = {
    '/': {
      title: '老J AI 實驗室 | AI 變現教學・自動化工具・一人公司實戰',
      description: '老J AI 實驗室：12年零售高管轉型 AI 創業，專為一人公司設計的 AI 變現實戰指南。提供精實創業思維、AI 自動化工作流、PLG 商業化路徑，助你打造高獲利 AI 事業。',
      path: '/',
      content: `<h1>老J AI 實驗室</h1>
        <p>專為一人公司設計的 AI 變現實戰指南</p>
        <p>12年零售業高管轉型 AI 創業，結合精實創業思維、AI 自動化工作流、PLG 商業化路徑，助你打造高獲利 AI 事業。</p>
        <h2>為什麼選擇老J AI 實驗室？</h2>
        <p>精準定位你的 AI 利基市場，打造自動化 AI 工作流，建立可規模化的 PLG 商業模式。</p>
        <nav><a href="/tools">AI 工具箱</a> | <a href="/blog">部落格</a> | <a href="/about">關於老J</a> | <a href="/contact">合作洽談</a></nav>`,
    },
    '/works': {
      title: '作品展示：唯夏 VXYA 官網與音樂 MV | 老J AI 實驗室',
      description: '老J 用 AI 做出來的古風虛擬歌手唯夏 VXYA：官方網站，以及《一念山河》《臥龍吟》《定風波》等觀看數最高的音樂 MV。也接受品牌合作與 MV 委託製作。',
      path: '/works',
      content: `<h1>唯夏 VXYA 官網與音樂 MV</h1>
        <p>唯夏是老J 用 AI 做出來的古風虛擬歌手，2026/4/29 發第一支影片。</p>
        <p>官方網站：<a href="https://www.vxyamusic.com/">唯夏 VXYA 官方網站</a></p>
        <p>音樂 MV：《一念山河》《臥龍吟》《定風波》《破雲槍》《一舞亂長安》《山河令》《梟雄》《無雙》、「唯你莫屬」虛擬演唱會。</p>
        <nav><a href="/">首頁</a> &gt; <a href="/works">作品展示</a></nav>`,
    },
    '/tools': {
      title: 'AI 工具箱 — 嚴選高效率 AI 變現工具 | 老J AI 實驗室',
      description: '精選 AI 工具推薦，涵蓋內容創作、自動化、數據分析等領域，每款工具皆經老J實測，附帶實戰使用心得。',
      path: '/tools',
      content: `<h1>AI 工具箱</h1>
        <p>嚴選高效率 AI 變現工具，每款工具皆經老J實測，附帶實戰使用心得與評分。</p>
        <p>涵蓋分類：內容創作、數據分析、命理占卜、商業應用、生活效率、學習資源。</p>
        <nav><a href="/">首頁</a> &gt; <a href="/tools">AI 工具箱</a></nav>`,
    },
    '/blog': {
      title: '部落格 — AI 變現實戰筆記 | 老J AI 實驗室',
      description: '老J AI 實驗室部落格：分享 AI 變現實戰經驗、自動化工作流教學、一人公司經營心得。',
      path: '/blog',
      content: `<h1>部落格</h1>
        <p>AI 變現實戰筆記，分享 AI 自動化、精實創業、一人公司經營心得。</p>
        <p>涵蓋主題：AI 應用、工具介紹、Vibe Coding 教學、技術教學、創業實戰。</p>
        <nav><a href="/">首頁</a> &gt; <a href="/blog">部落格</a></nav>`,
    },
    '/about': {
      title: '關於老J — 12年零售高管轉型 AI 創業 | 老J AI 實驗室',
      description: '老J，12年零售業高階管理經驗，現專注 AI 自動化變現與一人公司商業化路徑設計。',
      path: '/about',
      content: `<h1>關於老J</h1>
        <p>12年零售業高階管理經驗，從百億級連鎖品牌操盤到 AI 自動化一人公司。</p>
        <p>專長：精實創業/MVP思維、AI工作流自動化、零售電商品牌策略、PLG商業化路徑設計、Prompt Engineering。</p>
        <nav><a href="/">首頁</a> &gt; <a href="/about">關於老J</a></nav>`,
    },
    '/contact': {
      title: '合作洽談 | 老J AI 實驗室',
      description: '與老J AI 實驗室合作洽談，無論是 AI 顧問諮詢、企業培訓或商業合作，歡迎聯繫。',
      path: '/contact',
      content: `<h1>合作洽談</h1>
        <p>與老J預約免費諮詢，討論 AI 工作流自動化、品牌數位轉型、電商策略、一人公司 AI 化等合作方案。</p>
        <p>服務項目：AI工作流自動化、品牌數位轉型策略、電商策略規劃、一人公司AI化、PLG商業化路徑設計。</p>
        <nav><a href="/">首頁</a> &gt; <a href="/contact">合作洽談</a></nav>`,
    },
    '/privacy': {
      title: '隱私權政策 | 老J AI 實驗室',
      description: '老J AI 實驗室的隱私權政策：Cookie 使用說明、Google AdSense 廣告投放政策、個人資料保護方式。',
      path: '/privacy',
      content: `<h1>隱私權政策</h1>
        <p>本隱私權政策說明老J AI 實驗室如何蒐集、使用、儲存及保護您的個人資料。</p>
        <p>本網站使用 Cookie 提升瀏覽體驗，並使用 Google Analytics 分析流量及 Google AdSense 投放廣告。</p>
        <p>我們不會將您的個人資料出售、交換或出租給任何第三方。</p>
        <nav><a href="/">首頁</a> &gt; <a href="/privacy">隱私權政策</a></nav>`,
    },
  };
  return routes[pathname] || null;
}

function getBlogPostSeo(slug: string): RouteSeo & { coverImage?: string; publishedAt?: string; modifiedAt?: string; category?: string; author?: string } | null {
  try {
    const post = db.prepare("SELECT title, excerpt, content, cover_image, published_at, updated_at, category, author FROM blog_posts WHERE slug = ? AND status = 'published'").get(slug) as {
      title: string; excerpt: string; content: string; cover_image: string;
      published_at: string; updated_at: string; category: string; author: string;
    } | undefined;
    if (!post) return null;
    const plainText = (post.content || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const preview = plainText.slice(0, 300);
    const absImage = post.cover_image ? (post.cover_image.startsWith('http') ? post.cover_image : `${SITE_URL}${post.cover_image}`) : '';
    return {
      title: `${post.title} — 老J AI 實驗室`,
      description: post.excerpt || preview.slice(0, 160),
      path: `/blog/${encodeURIComponent(slug)}`,
      content: `<article><h1>${post.title}</h1>${absImage ? `<img src="${absImage}" alt="${post.title}" />` : ''}<p>${post.excerpt || ''}</p><p>${preview}</p><footer><span>作者：${post.author || '老J'}</span> · <span>分類：${post.category}</span> · <time datetime="${post.published_at}">${post.published_at}</time></footer>
        <nav><a href="/">首頁</a> &gt; <a href="/blog">部落格</a> &gt; ${post.title}</nav></article>`,
      coverImage: post.cover_image,
      publishedAt: post.published_at,
      modifiedAt: post.updated_at,
      category: post.category,
      author: post.author || '老J',
    };
  } catch { return null; }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function injectSeo(html: string, seo: RouteSeo): string {
  const fullUrl = `${SITE_URL}${seo.path}`;
  const descEscaped = seo.description.replace(/"/g, '&quot;');
  const titleEscaped = seo.title.replace(/"/g, '&quot;');

  // Replace title
  html = html.replace(/<title>.*?<\/title>/, `<title>${seo.title}</title>`);
  // Replace meta description
  html = html.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${descEscaped}" />`);
  // Replace canonical
  html = html.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${fullUrl}" />`);
  // Replace og:url
  html = html.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${fullUrl}" />`);
  // Replace og:title
  html = html.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${titleEscaped}" />`);
  // Replace og:description
  html = html.replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${descEscaped}" />`);
  // Replace twitter:title and twitter:description
  html = html.replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${titleEscaped}" />`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${descEscaped}" />`);

  // Inject hreflang tags before </head>
  const hreflangTags = `\n    <link rel="alternate" hreflang="zh-TW" href="${fullUrl}" />\n    <link rel="alternate" hreflang="x-default" href="${fullUrl}" />`;
  html = html.replace('</head>', `${hreflangTags}\n  </head>`);

  // Inject visible content for search engine bots (hidden from users by React hydration)
  html = html.replace(
    '<div id="root"></div>',
    `<div id="root"></div>\n    <noscript>${seo.content}</noscript>`
  );
  return html;
}

// ─── SPA Catch-All (must be LAST route) ──────────────────────────────────────
if (fs.existsSync(DIST_DIR)) {
  const indexHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf-8');

  app.get('*', (req, res) => {
    const pathname = req.path;

    // 尾斜線正規化：/about/ → /about（301，避免同內容多網址）
    if (pathname.length > 1 && pathname.endsWith('/')) {
      const qIdx = req.originalUrl.indexOf('?');
      const qs = qIdx >= 0 ? req.originalUrl.slice(qIdx) : '';
      res.redirect(301, pathname.replace(/\/+$/, '') + qs);
      return;
    }

    // Try static routes first, then blog posts
    let seo: RouteSeo | null = getStaticRouteSeo(pathname);
    let blogSeo: ReturnType<typeof getBlogPostSeo> = null;
    let notFound = false;
    if (!seo) {
      const blogMatch = pathname.match(/^\/blog\/(.+)$/);
      if (blogMatch) {
        // req.path 為百分比編碼，DB slug 為解碼後，需先解碼才對得上
        let slug = blogMatch[1];
        try { slug = decodeURIComponent(slug); } catch { /* 保留原值 */ }
        blogSeo = getBlogPostSeo(slug);
        seo = blogSeo;
        if (!blogSeo) {
          // 中文網址時期的舊 slug → 301 到英文新網址
          const newSlug = resolveSlugRedirect(db, slug);
          if (newSlug) {
            res.redirect(301, `/blog/${encodeURIComponent(newSlug)}`);
            return;
          }
          notFound = true; // 不存在的文章 → 404，避免 soft-404
        }
      } else if (pathname !== '/admin') {
        notFound = true; // 未定義路由 → 404，避免 soft-404 稀釋爬取額度
      }
    }

    // /blog 列表頁：注入全部文章連結，爬蟲不執行 JS 也能發現每篇文章
    if (seo && pathname === '/blog') {
      try {
        const posts = db.prepare("SELECT slug, title FROM blog_posts WHERE status = 'published' ORDER BY published_at DESC").all() as { slug: string; title: string }[];
        const links = posts.map(p => `<li><a href="/blog/${encodeURIComponent(p.slug)}">${escapeHtml(p.title)}</a></li>`).join('');
        if (links) seo = { ...seo, content: `${seo.content}\n        <h2>全部文章</h2><ul>${links}</ul>` };
      } catch { /* DB 異常時維持原內容 */ }
    }

    if (notFound) res.status(404);
    if (seo) {
      let result = injectSeo(indexHtml, seo);
      // Inject article-specific OG tags for blog posts
      if (blogSeo) {
        const articleMeta: string[] = [];
        // Change og:type to article
        result = result.replace(/<meta property="og:type" content="[^"]*" \/>/, '<meta property="og:type" content="article" />');
        if (blogSeo.publishedAt) articleMeta.push(`<meta property="article:published_time" content="${blogSeo.publishedAt}" />`);
        if (blogSeo.modifiedAt) articleMeta.push(`<meta property="article:modified_time" content="${blogSeo.modifiedAt}" />`);
        if (blogSeo.author) articleMeta.push(`<meta property="article:author" content="${blogSeo.author}" />`);
        if (blogSeo.category) articleMeta.push(`<meta property="article:section" content="${blogSeo.category}" />`);
        if (blogSeo.coverImage) {
          const absImage = blogSeo.coverImage.startsWith('http') ? blogSeo.coverImage : `${SITE_URL}${blogSeo.coverImage}`;
          result = result.replace(/<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${absImage}" />`);
          result = result.replace(/<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${absImage}" />`);
          articleMeta.push(`<meta property="og:image:width" content="1200" />`);
          articleMeta.push(`<meta property="og:image:height" content="630" />`);
        }
        // Inject server-side JSON-LD for blog posts (crawlers don't execute JS)
        const absImg = blogSeo.coverImage ? (blogSeo.coverImage.startsWith('http') ? blogSeo.coverImage : `${SITE_URL}${blogSeo.coverImage}`) : `${SITE_URL}/og-image.jpg`;
        const blogJsonLd = {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: blogSeo.title.replace(/ — 老J AI 實驗室$/, ''),
          description: blogSeo.description,
          image: absImg,
          author: { '@type': 'Person', name: blogSeo.author || '老J' },
          datePublished: blogSeo.publishedAt,
          dateModified: blogSeo.modifiedAt,
          url: `${SITE_URL}${blogSeo.path}`,
          publisher: { '@type': 'Organization', name: '老J AI 實驗室', url: SITE_URL },
          mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}${blogSeo.path}` },
        };
        articleMeta.push(`<script type="application/ld+json">${JSON.stringify(blogJsonLd)}</script>`);

        if (articleMeta.length) {
          result = result.replace('</head>', `    ${articleMeta.join('\n    ')}\n  </head>`);
        }
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store'); // 用 no-cache 時，還原閒置分頁仍會直接拿舊 HTML（連到舊 bundle）
      res.send(result);
    } else {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(indexHtml);
    }
  });
}

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
