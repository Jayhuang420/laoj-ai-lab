// 頁尾預設內容 — Layout（前台）與後台 FooterTab 共用的單一真相來源。
// 後台儲存過（DB 有 footer/main）就以 DB 為準；這裡只在 DB 沒資料時使用。
// icon：空字串＝依網址自動判斷平台（Instagram / Facebook / Threads / YouTube / TikTok / X / LINE / Email），
//       text＝強制顯示文字；其他值見 components/SocialIcon.tsx 的 SOCIAL_OPTIONS。
export interface FooterLink { label: string; url: string; icon?: string }
export interface FooterData { brandName: string; copyright: string; links: FooterLink[] }

export const FOOTER_DEFAULTS: FooterData = {
  brandName: '老 J AI 實驗室',
  copyright: '© {year} Old J AI Lab. All rights reserved.',
  links: [
    { label: '合作洽談', url: '/contact', icon: '' },
    { label: 'Instagram', url: 'https://www.instagram.com/oldjailab/', icon: '' },
    { label: 'FB粉專《老J AI實驗室》', url: 'https://www.facebook.com/profile.php?id=61581582131837', icon: '' },
    { label: 'Threads', url: 'https://www.threads.com/@jay770420', icon: '' },
    { label: 'Email', url: 'mailto:jshao0420@gmail.com', icon: '' },
    { label: '隱私權政策', url: '/privacy', icon: '' },
  ],
};

/** 防呆：把「看起來像 email 卻沒加 mailto:」的網址自動補上 mailto:，
 *  避免後台填成裸 email 時被當成站內路由而出現 404。 */
export function normalizeFooterUrl(url: string): string {
  const u = (url || '').trim();
  if (!u) return '#';
  if (/^[^\s@/]+@[^\s@]+\.[^\s@]+$/.test(u)) return `mailto:${u}`;
  return u;
}
