// 預約系統核心：台灣時區時段產生 + iCalendar (.ics) 邀請產生
//
// 設計重點：所有時段以「台灣牆上時間（UTC+8）」定義，不依賴伺服器本地時區
// （Zeabur 容器通常跑 UTC）。對外用帶 +08:00 的 ISO 字串當 slot id。

const TZ_OFFSET_MS = 8 * 60 * 60 * 1000; // 台灣 UTC+8
const SLOT_MINUTES = 30;
const START_HOUR = 14; // 14:00
const END_HOUR = 21; // 最後一場 20:30 結束於 21:00
const DAYS_AHEAD = 14;
const LEAD_BUFFER_MS = 2 * 60 * 60 * 1000; // 至少 2 小時後才能約

export interface Slot {
  iso: string; // "2026-06-15T14:00:00+08:00"  ← slot id
  date: string; // "2026-06-15"
  time: string; // "14:00"
  label: string; // "6/15（日）14:00"
  weekday: string; // "日"
}

const WD = ['日', '一', '二', '三', '四', '五', '六'];
const pad = (n: number) => String(n).padStart(2, '0');

/** 以 nowMs（UTC 毫秒）為基準，產生未來時段；排除已被預約 (bookedIso) 與過早的時段 */
export function generateSlots(nowMs: number, booked: Set<string>): Slot[] {
  const slots: Slot[] = [];
  // 取「台灣此刻」的日期元件：把時間 +8h 後讀 UTC 元件即得 TW 牆上時間
  const tw = new Date(nowMs + TZ_OFFSET_MS);
  const baseY = tw.getUTCFullYear();
  const baseM = tw.getUTCMonth();
  const baseD = tw.getUTCDate();

  for (let d = 0; d < DAYS_AHEAD; d++) {
    // 以 UTC 元件建立「TW 當天」的基準，避免本地時區干擾
    const dayUTC = new Date(Date.UTC(baseY, baseM, baseD + d));
    const Y = dayUTC.getUTCFullYear();
    const M = dayUTC.getUTCMonth();
    const D = dayUTC.getUTCDate();
    const weekday = dayUTC.getUTCDay(); // 0=日..6=六
    if (weekday === 0 || weekday === 6) continue; // 只開放週一～五

    for (let h = START_HOUR; h < END_HOUR; h++) {
      for (let m = 0; m < 60; m += SLOT_MINUTES) {
        // 該 slot 的「TW 牆上時間」對應的 UTC 瞬間 = TW 時間 - 8h
        const slotUTCms = Date.UTC(Y, M, D, h, m) - TZ_OFFSET_MS;
        if (slotUTCms < nowMs + LEAD_BUFFER_MS) continue; // 太近不開放
        const iso = `${Y}-${pad(M + 1)}-${pad(D)}T${pad(h)}:${pad(m)}:00+08:00`;
        if (booked.has(iso)) continue;
        slots.push({
          iso,
          date: `${Y}-${pad(M + 1)}-${pad(D)}`,
          time: `${pad(h)}:${pad(m)}`,
          weekday: WD[weekday],
          label: `${M + 1}/${D}（${WD[weekday]}）${pad(h)}:${pad(m)}`,
        });
      }
    }
  }
  return slots;
}

/** 驗證 slot iso 是否為合法、未過期的可預約格式（POST 時防偽造）*/
export function isValidSlot(iso: string, nowMs: number): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+08:00$/.test(iso)) return false;
  const slots = generateSlots(nowMs, new Set());
  return slots.some((s) => s.iso === iso);
}

/** 把 slot iso 轉成人看的標籤，例如 "6/15（日）14:00" */
export function slotLabel(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return iso;
  const [, Y, Mo, D, h, mi] = m;
  const wd = new Date(Date.UTC(+Y, +Mo - 1, +D)).getUTCDay();
  return `${+Mo}/${+D}（${WD[wd]}）${h}:${mi}`;
}

/** UTC Date → iCal UTC 格式 YYYYMMDDTHHMMSSZ */
function icalUTC(ms: number): string {
  const d = new Date(ms);
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

/** 產生 .ics 邀請內容（method:REQUEST，可被 Gmail/Google 日曆辨識並加入）*/
export function buildICS(opts: { iso: string; name: string; email: string; topic: string; nowMs: number }): string {
  const { iso, name, email, topic, nowMs } = opts;
  // iso 是 +08:00 牆上時間 → 直接用 Date 解析得到正確 UTC 瞬間
  const startMs = new Date(iso).getTime();
  const endMs = startMs + SLOT_MINUTES * 60 * 1000;
  const uid = `booking-${iso.replace(/[^0-9]/g, '')}-${Buffer.from(email).toString('hex').slice(0, 10)}@oldjailab.com`;
  const esc = (s: string) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//oldjailab//booking//ZH-TW',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${icalUTC(nowMs)}`,
    `DTSTART:${icalUTC(startMs)}`,
    `DTEND:${icalUTC(endMs)}`,
    `SUMMARY:${esc(`老J × ${name} 諮詢通話`)}`,
    `DESCRIPTION:${esc(`主題：${topic || '（未填）'}\n\n老 J AI 實驗室 · 通話前老J 會把會議連結傳給你。`)}`,
    'ORGANIZER;CN=老J:mailto:jshao0420@gmail.com',
    `ATTENDEE;CN=${esc(name)};RSVP=TRUE;PARTSTAT=NEEDS-ACTION:mailto:${email}`,
    'STATUS:CONFIRMED',
    'SEQUENCE:0',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
