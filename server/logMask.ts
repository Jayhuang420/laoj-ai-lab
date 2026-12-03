// ─── 主機紀錄遮罩 ─────────────────────────────────────────────────────────────
// 寄信、退訂、SMTP 錯誤訊息都會帶到完整信箱，主機紀錄又常被查詢，所以所有 console 輸出
// 寫出前一律把信箱遮成 ab***@gmail.com。只影響主機紀錄，不影響寄信、資料庫與後台畫面。
// 要在 server/index.ts 的第一個 import，其他模組載入時印的紀錄才會一起被遮。
import { format } from 'node:util';

// 「@」前面那一段（收件人名稱）。全形標點不算在內，避免把前面的中文說明一起吃掉。
const EMAIL_LOCAL = /([^\s<>"'`(),:;@[\]{}|\\/，。、：；！？（）「」『』【】《》→]+)@(?=[^\s@])/g;

export function maskEmails(text: string): string {
  return text.replace(EMAIL_LOCAL, (_m, local: string) => `${local.slice(0, local.length > 2 ? 2 : 1)}***@`);
}

for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
  const original = console[level].bind(console);
  console[level] = (...args: unknown[]) => original(maskEmails(format(...args)));
}
