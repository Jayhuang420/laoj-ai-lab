// ─── 寄信佇列 ─────────────────────────────────────────────────────────────────
// 所有寄給訂閱者的群發（新文章通知、彙整信、會員信件）都排進同一條佇列，一封一封寄。
// 以前是迴圈同時送出，幾十封同時開 SMTP 連線，Gmail 會擋掉一部分而且不會重寄
// （2026-12-01 第 48 篇實測 66 封只成功 38 封）。

export const MAIL_GAP_MS = 1200; // 每封間隔約 1.2 秒

export const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

let mailQueue: Promise<void> = Promise.resolve();

/** 把一個寄信工作排進佇列；前一個工作寄完才開始下一個。回傳這個工作完成的 Promise（不會 reject）。 */
export function enqueueMailJob(name: string, job: () => Promise<void>): Promise<void> {
  const run = mailQueue.then(job).catch(err => console.error(`[mail-queue] ${name} 失敗:`, err?.message || err));
  mailQueue = run;
  return run;
}
