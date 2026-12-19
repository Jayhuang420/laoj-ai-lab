// 首頁活動 Banner 的純函式：要不要顯示、今天是哪個票價階段。
// 內容由後台「首頁管理 → 活動 Banner」維護（預設值在 content/homeDefaults.ts）。

export interface EventTier {
  name: string;
  price: number;
  /** 這個票價從哪一天開始（YYYY-MM-DD，台北時間） */
  from: string;
}

/** 台北時間的今天（YYYY-MM-DD） */
export function taipeiToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/** 把 2026/12/9、2026-12-09 這類寫法統一成 2026-12-09；看不懂就回空字串 */
export function normDate(raw: unknown): string {
  const m = String(raw ?? '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
}

/** 2026-12-23 → 12/23 */
export function shortDate(raw: unknown): string {
  const d = normDate(raw);
  return d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '';
}

/**
 * 依今天日期找出目前的票價階段與下一階段。
 * 目前階段＝起算日已到的最後一個；還沒到第一個起算日時，顯示第一個階段。
 */
export function currentTier(tiers: unknown, today: string = taipeiToday()): { current: EventTier | null; next: EventTier | null } {
  const list: EventTier[] = (Array.isArray(tiers) ? tiers : [])
    .map((t: any) => ({ name: String(t?.name ?? ''), price: Number(t?.price) || 0, from: normDate(t?.from) }))
    .filter(t => t.price > 0)
    .sort((a, b) => a.from.localeCompare(b.from));
  if (!list.length) return { current: null, next: null };
  let idx = 0;
  list.forEach((t, i) => { if (t.from <= today) idx = i; });
  return { current: list[idx], next: list[idx + 1] ?? null };
}

/** 顯示條件：沒被關掉、有報名連結、活動還沒結束（endsAt 看不懂時當作還沒結束） */
export function isEventBannerVisible(
  b: { display?: string; url?: string; endsAt?: string } | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!b || b.display === 'off' || !String(b.url || '').trim()) return false;
  const end = Date.parse(String(b.endsAt || ''));
  return Number.isNaN(end) ? true : now <= end;
}

/** 站內路徑補成完整網址；不是 http(s)、也不是站內路徑的一律丟掉 */
function absUrl(raw: unknown, siteUrl: string): string {
  const s = String(raw ?? '').trim();
  if (/^https?:\/\//i.test(s)) return s;
  return s.startsWith('/') && !s.startsWith('//') ? `${siteUrl}${s}` : '';
}

/** 戰績數字（最多 3 個），取法和首頁 Banner 相同：數字或說明至少有一個才算 */
function publicStats(items: unknown): { value: string; label: string }[] {
  return (Array.isArray(items) ? items : [])
    .map((s: any) => ({ value: String(s?.metric ?? '').trim(), label: String(s?.metricLabel ?? '').trim() }))
    .filter(s => s.value || s.label)
    .slice(0, 3);
}

/**
 * 給自家其他站（鈴聲工具的活動卡、賓果工具頁尾的報名區）放同一檔活動用的公開資料（GET /api/public/live-event）。
 * 只挑宣傳需要的欄位，票價階段在這裡先算好；不該顯示時只回 { visible: false }。
 */
export function toPublicLiveEvent(b: Record<string, any> | null | undefined, siteUrl: string, now: number = Date.now()) {
  const url = String(b?.url ?? '').trim();
  if (!b || !isEventBannerVisible(b, now) || !/^https?:\/\//i.test(url)) return { visible: false as const };
  const { current, next } = currentTier(b.tiers, taipeiToday(new Date(now)));
  const text = (k: string) => String(b[k] ?? '').trim();
  const cover = absUrl(b.cover, siteUrl);
  return {
    visible: true as const,
    badgeText: text('badgeText'),
    kicker: text('kicker'),
    title: text('title'),
    highlight: text('highlight'),
    subtitle: text('subtitle'),
    stats: publicStats(b.items),
    dateText: text('dateText'),
    note: text('note'),
    buttonText: text('buttonText') || '立即報名',
    url,
    cover,
    coverMobile: absUrl(b.coverMobile, siteUrl) || cover,
    originalPrice: Number(b.originalPrice) || 0,
    tier: current ? { name: current.name, price: current.price } : null,
    next: next ? { name: next.name, price: next.price, from: next.from, fromLabel: shortDate(next.from) } : null,
    endsAt: text('endsAt'),
  };
}
