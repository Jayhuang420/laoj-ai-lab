/**
 * 送 GA4 事件。GA 沒載入（被廣告阻擋器擋掉、或在後台頁停用）時安靜略過，不影響表單。
 * 訂閱成功送 generate_lead（GA4 建議事件），GA4 後台已設為「重要事件」。
 */
export function trackEvent(name: string, params: Record<string, unknown> = {}) {
  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag === 'function') gtag('event', name, params);
  } catch {
    /* 追蹤失敗不影響使用者操作 */
  }
}
