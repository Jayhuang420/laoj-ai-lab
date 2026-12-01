/**
 * 後台「總覽」BI 介面的資料來源：
 *   1. GA4 Data API（服務帳戶，唯讀）：流量、來源、頁面、裝置、地區、事件、即時在線
 *   2. 官網資料庫：訂閱、詢問、工具點擊（GA4 沒有設重要事件，轉換數據以資料庫為準）
 *
 * 環境變數：
 *   GA4_SA_KEY_B64   服務帳戶 JSON 金鑰（base64；也接受原始 JSON）。沒設時回 configured:false，前台改顯示設定提示。
 *   GA4_PROPERTY_ID  GA4 資源 ID（預設 527666722 = OLDJAILAB）
 *   GA4_SITE_STREAM_ID / GA4_RINGTONE_STREAM_ID  資料串流 ID（預設官網 13875588961、YT 鈴聲工具 14049356384）
 */
import crypto from 'crypto';
import type { Express, RequestHandler } from 'express';
import db from './db.js';

type Range = 7 | 28 | 90;
type StreamKey = 'site' | 'ringtone' | 'all';

const PROPERTY_ID = process.env.GA4_PROPERTY_ID || '527666722';
const STREAM_IDS: Record<Exclude<StreamKey, 'all'>, string> = {
  site: process.env.GA4_SITE_STREAM_ID || '13875588961',
  ringtone: process.env.GA4_RINGTONE_STREAM_ID || '14049356384',
};

/* ── 服務帳戶 ─────────────────────────────────────────────────────────────── */
interface ServiceAccount { client_email: string; private_key: string }

function loadServiceAccount(): ServiceAccount | null {
  const raw = (process.env.GA4_SA_KEY_B64 || process.env.GA4_SA_KEY || '').trim();
  if (!raw) return null;
  try {
    const text = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const sa = JSON.parse(text);
    if (!sa.client_email || !sa.private_key) throw new Error('缺少 client_email 或 private_key');
    return { client_email: sa.client_email, private_key: sa.private_key };
  } catch (e: any) {
    console.error('[ga4] 服務帳戶金鑰格式錯誤，GA4 總覽停用：', e.message);
    return null;
  }
}
const SA = loadServiceAccount();
if (SA) console.log(`[ga4] 已啟用（資源 ${PROPERTY_ID}，服務帳戶 ${SA.client_email}）`);

/* ── OAuth：服務帳戶 JWT 換 access token，快取到過期前 5 分鐘 ─────────────── */
let cachedToken: { token: string; exp: number } | null = null;
const b64url = (input: string | Buffer) =>
  Buffer.from(input).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

async function getAccessToken(): Promise<string> {
  if (!SA) throw new Error('GA4 未設定');
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.exp - 300 > now) return cachedToken.token;
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({
    iss: SA.client_email,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const signature = b64url(crypto.createSign('RSA-SHA256').update(`${header}.${claims}`).sign(SA.private_key));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signature}`,
    }),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error(`GA4 授權失敗（HTTP ${res.status}）`);
  cachedToken = { token: data.access_token, exp: now + Number(data.expires_in || 3600) };
  return cachedToken.token;
}

async function ga4(method: 'batchRunReports' | 'runRealtimeReport', body: unknown): Promise<any> {
  const token = await getAccessToken();
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${PROPERTY_ID}:${method}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`GA4 ${method} 失敗（HTTP ${res.status}）${data?.error?.message ? '：' + data.error.message : ''}`.slice(0, 300));
  return data;
}

/* ── 日期：一律用台灣時間；本期＝近 N 天（不含今天），上期＝再往前 N 天 ───── */
const DAY_MS = 86_400_000;
const twDate = (daysAgo: number) => new Date(Date.now() + 8 * 3600_000 - daysAgo * DAY_MS).toISOString().slice(0, 10);
const addDays = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

function periodFor(range: Range) {
  return { start: twDate(range), end: twDate(1), prevStart: twDate(range * 2), prevEnd: twDate(range + 1) };
}
type Period = ReturnType<typeof periodFor>;

/* ── GA4 回傳列轉成物件 ───────────────────────────────────────────────────── */
const num = (v: unknown) => Number(v ?? 0) || 0;
function rowsOf(report: any): Record<string, any>[] {
  const dims: string[] = (report?.dimensionHeaders || []).map((h: any) => h.name);
  const mets: string[] = (report?.metricHeaders || []).map((h: any) => h.name);
  return (report?.rows || []).map((r: any) => {
    const o: Record<string, any> = {};
    dims.forEach((d, i) => { o[d] = r.dimensionValues?.[i]?.value ?? ''; });
    mets.forEach((m, i) => { o[m] = num(r.metricValues?.[i]?.value); });
    return o;
  });
}
const avgEngagement = (r: Record<string, any>) => (r.activeUsers ? num(r.userEngagementDuration) / r.activeUsers : 0);
const metricList = (...names: string[]) => names.map(name => ({ name }));
const byMetricDesc = (metricName: string) => [{ metric: { metricName }, desc: true }];

function streamFilter(stream: StreamKey) {
  if (stream === 'all') return undefined;
  return { filter: { fieldName: 'streamId', stringFilter: { value: STREAM_IDS[stream] } } };
}
/** 熱門頁面排除後台（老J 自己開後台也會被 GA4 記到） */
function pagesFilter(stream: StreamKey) {
  const notAdmin = { notExpression: { filter: { fieldName: 'pagePath', stringFilter: { matchType: 'BEGINS_WITH', value: '/admin' } } } };
  const s = streamFilter(stream);
  return s ? { andGroup: { expressions: [s, notAdmin] } } : notAdmin;
}

/* ── 總覽報表（2 次 batchRunReports，共 10 份報表）─────────────────────────── */
async function buildOverview(range: Range, stream: StreamKey, p: Period) {
  const cur = { startDate: p.start, endDate: p.end, name: 'cur' };
  const prev = { startDate: p.prevStart, endDate: p.prevEnd, name: 'prev' };
  const filter = streamFilter(stream);
  const req = (extra: Record<string, unknown>) => ({ ...(filter ? { dimensionFilter: filter } : {}), ...extra });

  const [a, b] = await Promise.all([
    ga4('batchRunReports', {
      requests: [
        req({ dateRanges: [cur, prev], metrics: metricList('activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'engagementRate', 'userEngagementDuration', 'eventCount') }),
        req({
          dateRanges: [cur, prev], dimensions: [{ name: 'date' }],
          metrics: metricList('activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'engagementRate', 'userEngagementDuration'),
          limit: 1000,
        }),
        {
          dimensionFilter: pagesFilter(stream),
          dateRanges: [cur], dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
          metrics: metricList('screenPageViews', 'activeUsers', 'userEngagementDuration'),
          orderBys: byMetricDesc('screenPageViews'), limit: 30,
        },
        req({ dateRanges: [cur], dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: metricList('sessions', 'activeUsers'), orderBys: byMetricDesc('sessions'), limit: 12 }),
        req({ dateRanges: [cur], dimensions: [{ name: 'sessionSourceMedium' }], metrics: metricList('sessions', 'activeUsers'), orderBys: byMetricDesc('sessions'), limit: 8 }),
      ],
    }),
    ga4('batchRunReports', {
      requests: [
        req({ dateRanges: [cur], dimensions: [{ name: 'deviceCategory' }], metrics: metricList('activeUsers'), orderBys: byMetricDesc('activeUsers') }),
        req({ dateRanges: [cur], dimensions: [{ name: 'newVsReturning' }], metrics: metricList('activeUsers') }),
        req({ dateRanges: [cur], dimensions: [{ name: 'countryId' }, { name: 'country' }], metrics: metricList('activeUsers'), orderBys: byMetricDesc('activeUsers'), limit: 8 }),
        req({ dateRanges: [cur], dimensions: [{ name: 'city' }], metrics: metricList('activeUsers'), orderBys: byMetricDesc('activeUsers'), limit: 8 }),
        req({ dateRanges: [cur], dimensions: [{ name: 'eventName' }], metrics: metricList('eventCount'), orderBys: byMetricDesc('eventCount'), limit: 12 }),
      ],
    }),
  ]);
  const [kpiR, trendR, pagesR, channelR, sourceR] = a.reports || [];
  const [deviceR, visitorR, countryR, cityR, eventR] = b.reports || [];

  // KPI：本期／上期
  const kRows = rowsOf(kpiR);
  const kc = kRows.find(r => r.dateRange === 'cur') || {};
  const kp = kRows.find(r => r.dateRange === 'prev') || {};
  const pair = (key: string) => ({ cur: num(kc[key]), prev: num(kp[key]) });
  const kpis = {
    activeUsers: pair('activeUsers'),
    newUsers: pair('newUsers'),
    sessions: pair('sessions'),
    screenPageViews: pair('screenPageViews'),
    engagementRate: pair('engagementRate'),
    avgEngagementTime: { cur: avgEngagement(kc), prev: avgEngagement(kp) },
    eventCount: pair('eventCount'),
  };

  // 每日趨勢：GA4 沒資料的日子不回傳，這裡補 0；上期與本期按「第幾天」對齊
  const tMap = new Map<string, Record<string, any>>();
  for (const r of rowsOf(trendR)) tMap.set(`${r.dateRange}|${r.date}`, r);
  const pickDay = (r: Record<string, any> = {}) => ({
    activeUsers: num(r.activeUsers), newUsers: num(r.newUsers), sessions: num(r.sessions),
    screenPageViews: num(r.screenPageViews), engagementRate: num(r.engagementRate), avgEngagementTime: avgEngagement(r),
  });
  const trend = Array.from({ length: range }, (_, i) => {
    const date = addDays(p.start, i);
    const prevDate = addDays(p.prevStart, i);
    return {
      date, prevDate,
      cur: pickDay(tMap.get(`cur|${date.replace(/-/g, '')}`)),
      prev: pickDay(tMap.get(`prev|${prevDate.replace(/-/g, '')}`)),
    };
  });

  // 熱門頁面：同一路徑可能有多個標題，合併後取瀏覽最多的標題
  const pageMap = new Map<string, { path: string; title: string; titleViews: number; views: number; users: number; eng: number }>();
  for (const r of rowsOf(pagesR)) {
    const e = pageMap.get(r.pagePath) || { path: r.pagePath, title: '', titleViews: -1, views: 0, users: 0, eng: 0 };
    e.views += num(r.screenPageViews);
    e.users += num(r.activeUsers);
    e.eng += num(r.userEngagementDuration);
    if (num(r.screenPageViews) > e.titleViews) { e.title = r.pageTitle; e.titleViews = num(r.screenPageViews); }
    pageMap.set(r.pagePath, e);
  }
  const pages = [...pageMap.values()]
    .sort((x, y) => y.views - x.views)
    .slice(0, 10)
    .map(e => ({ path: e.path, title: e.title, views: e.views, users: e.users, avgEngagementTime: e.users ? e.eng / e.users : 0 }));

  return {
    kpis,
    trend,
    pages,
    channels: rowsOf(channelR).map(r => ({ name: r.sessionDefaultChannelGroup, sessions: r.sessions, users: r.activeUsers })),
    sources: rowsOf(sourceR).map(r => ({ name: r.sessionSourceMedium, sessions: r.sessions, users: r.activeUsers })),
    devices: rowsOf(deviceR).map(r => ({ name: r.deviceCategory, users: r.activeUsers })),
    visitorTypes: rowsOf(visitorR).map(r => ({ name: r.newVsReturning, users: r.activeUsers })),
    countries: rowsOf(countryR).map(r => ({ code: r.countryId, name: r.country, users: r.activeUsers })),
    cities: rowsOf(cityR).map(r => ({ name: r.city, users: r.activeUsers })),
    events: rowsOf(eventR).map(r => ({ name: r.eventName, count: r.eventCount })),
    fetchedAt: new Date().toISOString(),
  };
}

/* ── 即時：過去 30 分鐘在線人數與正在看的頁面 ─────────────────────────────── */
async function buildRealtime(stream: StreamKey) {
  const filter = streamFilter(stream);
  const r = await ga4('runRealtimeReport', {
    ...(filter ? { dimensionFilter: filter } : {}),
    dimensions: [{ name: 'unifiedScreenName' }],
    metrics: [{ name: 'activeUsers' }],
    metricAggregations: ['TOTAL'],
    orderBys: byMetricDesc('activeUsers'),
    limit: 6,
  });
  return {
    activeUsers: num(r.totals?.[0]?.metricValues?.[0]?.value),
    pages: rowsOf(r)
      .filter(x => !String(x.unifiedScreenName).startsWith('後台管理'))
      .map(x => ({ name: x.unifiedScreenName, users: x.activeUsers })),
    fetchedAt: new Date().toISOString(),
  };
}

/* ── 官網資料庫的經營數據（時間欄位存台灣時間字串）─────────────────────────── */
function businessMetrics(p: Period) {
  const countBetween = (table: string, col: string, start: string, end: string) =>
    num((db.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE ${col} >= ? AND ${col} < ?`)
      .get(`${start} 00:00:00`, `${addDays(end, 1)} 00:00:00`) as any)?.c);
  const pairOf = (table: string, col: string) => ({
    cur: countBetween(table, col, p.start, p.end),
    prev: countBetween(table, col, p.prevStart, p.prevEnd),
  });
  const curArgs = [`${p.start} 00:00:00`, `${addDays(p.end, 1)} 00:00:00`];
  return {
    newSubscribers: pairOf('subscribers', 'created_at'),
    totalSubscribers: num((db.prepare('SELECT COUNT(*) AS c FROM subscribers').get() as any)?.c),
    inquiries: pairOf('inquiries', 'created_at'),
    toolClicks: pairOf('tool_clicks', 'clicked_at'),
    subscriberSources: db.prepare(
      `SELECT COALESCE(NULLIF(source, ''), 'website') AS name, COUNT(*) AS count FROM subscribers
       WHERE created_at >= ? AND created_at < ? GROUP BY 1 ORDER BY 2 DESC`,
    ).all(...curArgs),
    topTools: db.prepare(
      `SELECT COALESCE(NULLIF(tool_title, ''), tool_url) AS name, COUNT(*) AS count FROM tool_clicks
       WHERE clicked_at >= ? AND clicked_at < ? GROUP BY 1 ORDER BY 2 DESC LIMIT 6`,
    ).all(...curArgs),
  };
}

/* ── 快取：總覽 10 分鐘、即時 60 秒；按「重新整理」最快 30 秒重抓一次 ───────── */
const cache = new Map<string, { at: number; data: any }>();
async function cached<T>(key: string, ttlMs: number, fresh: boolean, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && (age < 30_000 || (!fresh && age < ttlMs))) return hit.data;
  const data = await fn();
  cache.set(key, { at: Date.now(), data });
  return data;
}

const parseRange = (v: unknown): Range => ([7, 28, 90].includes(Number(v)) ? Number(v) : 28) as Range;
const parseStream = (v: unknown): StreamKey => (['site', 'ringtone', 'all'].includes(String(v)) ? String(v) : 'site') as StreamKey;

export function registerGa4Routes(app: Express, adminAuth: RequestHandler) {
  app.get('/api/admin/ga4/overview', adminAuth, async (req, res) => {
    const range = parseRange(req.query.range);
    const stream = parseStream(req.query.stream);
    const period = periodFor(range);
    const base = { range, stream, period, propertyId: PROPERTY_ID, business: businessMetrics(period) };
    if (!SA) { res.json({ configured: false, ...base }); return; }
    try {
      const ga = await cached(`ov|${range}|${stream}|${period.end}`, 10 * 60_000, req.query.refresh === '1', () => buildOverview(range, stream, period));
      res.json({ configured: true, ...base, ...ga });
    } catch (e: any) {
      console.error('[ga4] 總覽讀取失敗：', e.message);
      res.json({ configured: true, ...base, error: e.message });
    }
  });

  app.get('/api/admin/ga4/realtime', adminAuth, async (req, res) => {
    const stream = parseStream(req.query.stream);
    if (!SA) { res.json({ configured: false }); return; }
    try {
      res.json({ configured: true, ...(await cached(`rt|${stream}`, 60_000, false, () => buildRealtime(stream))) });
    } catch (e: any) {
      console.error('[ga4] 即時讀取失敗：', e.message);
      res.json({ configured: true, error: e.message });
    }
  });
}
