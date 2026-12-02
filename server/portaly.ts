/**
 * Portaly 商品 Webhook → Discord 通知
 *
 * 有人在 Portaly 結帳成功（或退款）時，Portaly 會把訂單 POST 到 /api/webhooks/portaly。
 * 驗證簽章後，存一筆不含個資的紀錄（避免 Portaly 重送時重複通知），再發一則訊息到 Discord。
 *
 * 環境變數：
 *   PORTALY_WEBHOOK_SECRET  Portaly「設定商品 Webhook」視窗的「加密金鑰」。沒設時一律回 503、不處理。
 *
 * 簽章：X-Portaly-Signature = hex(HMAC-SHA256(JSON.stringify(data), 加密金鑰))
 * 官方說明：https://portaly.notion.site/Webhook-42514a68630346dca528d5b5bc42df3f
 *
 * 注意：要在 express.json() 之前掛載，驗簽章需要 Portaly 送來的原始內容。
 * 訂單內容含買家個資，不可寫進 log。
 */
import crypto from 'crypto';
import express, { type Express } from 'express';
import db from './db.js';
import { postDiscordPlain } from './discord.js';

/* 已知商品（2026-12 的 Portaly 商品清單）；新增商品時補在這裡，沒列到的會顯示商品 ID */
const PRODUCT_NAMES: Record<string, string> = {
  '2sjks8kDdOgkrfhuEQPN': '不露臉 AI 音樂頻道變現攻略｜電子書・自學版',
  '8IGAhKsgC7yFAKnr2amu': '不露臉 AI 音樂頻道變現指南（免費領取）',
  PgnPFWo3OapiFQ7NURyP: '用AI打造你的第一條被動收入（完整課程）',
};
const PAYMENT_NAMES: Record<string, string> = { tappay: '信用卡／行動支付', paypal: 'PayPal' };

db.exec(`
  CREATE TABLE IF NOT EXISTS portaly_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL,
    event TEXT NOT NULL,
    product_id TEXT DEFAULT '',
    amount REAL DEFAULT 0,
    currency TEXT DEFAULT '',
    payment_method TEXT DEFAULT '',
    coupon TEXT DEFAULT '',
    order_created_at TEXT DEFAULT '',
    notified INTEGER DEFAULT 0,
    received_at TEXT NOT NULL DEFAULT (datetime('now', '+8 hours')),
    UNIQUE(order_id, event)
  )
`);

export interface PortalyOrder {
  id?: string;
  productId?: string;
  amount?: number;
  currency?: string;
  couponCode?: string;
  discount?: number;
  netTotal?: number;
  paymentMethod?: string;
  createdAt?: string;
  customerData?: { name?: string; email?: string; phone?: string; customFields?: [string, string][] };
}

/* ── 簽章 ─────────────────────────────────────────────────────────────────── */
function hmacHex(text: string, secret: string) {
  return crypto.createHmac('sha256', secret).update(text).digest('hex');
}
function equalHex(a: string, b: string) {
  if (!/^[0-9a-f]{64}$/.test(a) || !/^[0-9a-f]{64}$/.test(b)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

/** 從原始文字裡抓出最外層 "data" 的原文（保留 Portaly 的鍵順序與寫法） */
export function rawDataText(raw: string): string | null {
  const m = /"data"\s*:\s*/.exec(raw);
  if (!m) return null;
  const start = m.index + m[0].length;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < raw.length; i++) {
    const c = raw[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) return raw.slice(start, i + 1);
    }
  }
  return null;
}

/** 官方寫法是 JSON.stringify(data)；另外比對原文，避免序列化差異造成真訂單被擋 */
export function verifyPortalySignature(rawBody: string, data: unknown, signature: string, secret: string): boolean {
  const sig = (signature || '').trim().toLowerCase();
  const candidates = [JSON.stringify(data), rawDataText(rawBody)].filter((s): s is string => !!s);
  return candidates.some(text => equalHex(hmacHex(text, secret), sig));
}

/* ── 通知內容 ─────────────────────────────────────────────────────────────── */
const clean = (s: unknown, max = 120) =>
  String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/([\\*_~`|>])/g, '\\$1').trim().slice(0, max);
const money = (n: unknown, currency?: string) => {
  const v = Number(n) || 0;
  return currency && currency !== 'TWD' ? `${currency} ${v.toLocaleString('en-US')}` : `NT$${v.toLocaleString('en-US')}`;
};
const twTime = (iso?: string) => {
  const d = iso ? new Date(iso) : new Date();
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('sv-SE', { timeZone: 'Asia/Taipei' }).slice(0, 16);
};

export function buildOrderMessage(event: string, o: PortalyOrder): string {
  const amount = Number(o.amount) || 0;
  const free = event === 'paid' && amount === 0;
  const title = event === 'refund' ? '↩️ **有訂單退款**' : free ? '🎁 **有人領取了 Portaly 免費商品！**' : '🛒 **Portaly 有新訂單！**';
  const lines = [title, `• 商品：${clean(PRODUCT_NAMES[o.productId || ''] || `未列入清單的商品（ID：${o.productId || '未知'}）`)}`];
  if (!free) {
    const discount = Number(o.discount) || 0;
    const coupon = o.couponCode ? `，折扣碼 ${clean(o.couponCode, 40)}` : '';
    lines.push(`• 金額：${money(amount, o.currency)}${discount ? `（折扣 ${money(discount, o.currency)}${coupon}）` : coupon ? `（${coupon.slice(1)}）` : ''}`);
    if (event === 'paid' && typeof o.netTotal === 'number') lines.push(`• 預估淨收入：${money(o.netTotal, o.currency)}`);
    if (o.paymentMethod) lines.push(`• 付款方式：${clean(PAYMENT_NAMES[o.paymentMethod] || o.paymentMethod, 40)}`);
  }
  const c = o.customerData || {};
  lines.push(`• 買家：${clean(c.name, 60) || '(未填)'}（${clean(c.email, 100) || '未填 Email'}）`);
  if (Array.isArray(c.customFields)) {
    for (const pair of c.customFields.slice(0, 3)) {
      if (Array.isArray(pair)) lines.push(`• ${clean(pair[0], 60)}：${clean(pair[1], 120)}`);
    }
  }
  lines.push(`• 訂單編號：${clean(o.id, 60) || '(無)'}`, `• 時間：${twTime(o.createdAt)}`);
  return lines.join('\n').slice(0, 1900);
}

async function notifyOrder(rowId: number, event: string, order: PortalyOrder) {
  const content = buildOrderMessage(event, order);
  for (const waitMs of [0, 3_000, 15_000]) {
    if (waitMs) await new Promise(r => setTimeout(r, waitMs));
    if (await postDiscordPlain(content)) {
      db.prepare('UPDATE portaly_orders SET notified = 1 WHERE id = ?').run(rowId);
      return;
    }
  }
  console.error(`[portaly] Discord 通知失敗（訂單紀錄 #${rowId} 的 notified 仍為 0）`);
}

/* ── 路由 ─────────────────────────────────────────────────────────────────── */
export function registerPortalyWebhook(app: Express) {
  app.post('/api/webhooks/portaly', express.raw({ type: () => true, limit: '256kb' }), (req, res) => {
    const secret = (process.env.PORTALY_WEBHOOK_SECRET || '').trim();
    if (!secret) {
      console.warn('[portaly] 沒設 PORTALY_WEBHOOK_SECRET，拒收');
      res.status(503).json({ error: 'webhook not configured' });
      return;
    }
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
    let payload: any;
    try { payload = JSON.parse(raw); } catch { payload = null; }
    const data = payload?.data as PortalyOrder | undefined;
    if (!data || typeof data !== 'object' || !verifyPortalySignature(raw, data, req.get('x-portaly-signature') || '', secret)) {
      console.warn('[portaly] 簽章不符或內容格式錯誤，拒收');
      res.status(401).json({ error: 'invalid signature' });
      return;
    }
    const event = String(payload.event || '');
    if (event !== 'paid' && event !== 'refund') {
      console.log(`[portaly] 收到未處理的事件：${event.slice(0, 40)}`);
      res.json({ ok: true, ignored: true });
      return;
    }
    const orderId = String(data.id || '') || crypto.createHash('sha256').update(raw).digest('hex').slice(0, 20);
    const inserted = db.prepare(
      `INSERT OR IGNORE INTO portaly_orders (order_id, event, product_id, amount, currency, payment_method, coupon, order_created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(orderId, event, String(data.productId || ''), Number(data.amount) || 0, String(data.currency || ''),
      String(data.paymentMethod || ''), String(data.couponCode || ''), String(data.createdAt || ''));
    if (!inserted.changes) {
      res.json({ ok: true, duplicate: true });
      return;
    }
    res.json({ ok: true });
    console.log(`[portaly] 收到 ${event} 訂單（紀錄 #${inserted.lastInsertRowid}，金額 ${Number(data.amount) || 0}）`);
    notifyOrder(Number(inserted.lastInsertRowid), event, data).catch(err => console.error('[portaly] 通知流程出錯：', err?.message || err));
  });
}
